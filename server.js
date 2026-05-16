require('dotenv').config();
const express = require('express');
const multer = require('multer');
const Anthropic = require('@anthropic-ai/sdk');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json({ limit: '50mb' }));

// プロジェクト保存フォルダ
const projectsDir = path.join(__dirname, 'projects');
if (!fs.existsSync(projectsDir)) fs.mkdirSync(projectsDir);

// ========== GET /api/projects — 一覧取得 ==========
app.get('/api/projects', (req, res) => {
  try {
    const files = fs.readdirSync(projectsDir).filter(f => f.endsWith('.json'));
    const projects = files.map(f => {
      const data = JSON.parse(fs.readFileSync(path.join(projectsDir, f), 'utf8'));
      return { id: data.id, name: data.name, concept: data.concept, createdAt: data.createdAt };
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(projects);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== GET /api/projects/:id — 1件取得 ==========
app.get('/api/projects/:id', (req, res) => {
  const file = path.join(projectsDir, `${req.params.id}.json`);
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Not found' });
  res.json(JSON.parse(fs.readFileSync(file, 'utf8')));
});

// ========== DELETE /api/projects/:id — 削除 ==========
app.delete('/api/projects/:id', (req, res) => {
  const file = path.join(projectsDir, `${req.params.id}.json`);
  if (fs.existsSync(file)) fs.unlinkSync(file);
  res.json({ success: true });
});

// multer: メモリに保存（最大10MB/枚）
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('画像ファイルのみアップロード可能です'));
  }
});

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

// PNG export はフロントエンド（Canvas API）で処理するため Puppeteer 不要

// ========== POST /api/generate ==========
app.post('/api/generate', upload.fields([
  { name: 'floorPlan', maxCount: 1 },
  { name: 'references', maxCount: 5 }
]), async (req, res) => {
  try {
    const storeName   = req.body.storeName   || '無題';
    const conceptText = req.body.conceptText || '';
    const floorPlanFile   = req.files?.['floorPlan']?.[0];
    const referenceFiles  = req.files?.['references'] || [];

    // ---- メッセージコンテンツを組み立て ----
    const content = [];

    // システム指示（キャッシュ対象）
    content.push({
      type: 'text',
      text: `あなたはBlenderで店舗・背景の3DCGを制作するクリエイター向けの、店舗レイアウト設計AIです。
間取り図と参考画像を解析し、SVG形式のレイアウトラフ画を生成します。

【SVGラフ画に含めること】
① 平面図（フロアごと）
  - 外壁・間仕切りの形状
  - 主要な家具・什器の配置（棚・カウンター・テーブル等）
  - 出入口・窓・階段の位置
  - 照明の位置（記号で表示）
  - スケールバー・凡例

② 雰囲気・制作メモ
  - 素材・色味の方向性（具体的な素材名・カラーコード）
  - 照明演出のポイント（自然光の有無・照明温度・演出方法）
  - 特徴的な空間演出
  - Blenderでのカメラアングル候補・ライティングヒント
  - 業種に合った小物配置アドバイス
  - 窓外の景色・奥行き表現の提案

【SVGスタイル指定】
- viewBox="0 0 920 1840" width="920" height="1840"
- 背景色: #0e0e1c（ダーク）
- メインアクセント: #c9a227（ゴールド）
- テキスト: 日本語OK、読みやすいフォントサイズ
- 平面図は見やすくシンプルに（建築図面ほど正確でなくてよい）
- 複数フロアがある場合はフロアごとに分けて描く

【出力形式】
SVGコードのみを出力してください（説明文・前置き不要）。
\`\`\`svg で始まり \`\`\` で終わる形式で出力してください。`,
      cache_control: { type: 'ephemeral' }
    });

    // 間取り図
    if (floorPlanFile) {
      content.push({ type: 'text', text: '---\n【間取り図（以下の画像を参照）】' });
      content.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: floorPlanFile.mimetype,
          data: floorPlanFile.buffer.toString('base64')
        }
      });
    }

    // 参考画像
    if (referenceFiles.length > 0) {
      content.push({ type: 'text', text: `---\n【参考画像（${referenceFiles.length}枚）― 雰囲気・スタイル・小物の参考に】` });
      for (const ref of referenceFiles) {
        content.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: ref.mimetype,
            data: ref.buffer.toString('base64')
          }
        });
      }
    }

    // 作品情報
    content.push({
      type: 'text',
      text: `---\n【作品名】${storeName}\n【コンセプト・雰囲気の説明】\n${conceptText}\n\n上記の間取り図と参考画像を参考に、SVGレイアウトラフ画を生成してください。`
    });

    // ---- Claude API 呼び出し ----
    console.log(`[Generate] storeName="${storeName}" | images: floorPlan=${!!floorPlanFile} refs=${referenceFiles.length}`);

    const message = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 8000,
      messages: [{ role: 'user', content }]
    });

    const responseText = message.content[0]?.text || '';
    console.log(`[Generate] Done. input_tokens=${message.usage?.input_tokens} output_tokens=${message.usage?.output_tokens}`);

    // SVGコードを抽出
    const svgMatch = responseText.match(/```(?:svg)?\s*([\s\S]*?)```/);
    let svg = svgMatch ? svgMatch[1].trim() : responseText.trim();
    // 残ったコードフェンスを念のため除去
    svg = svg.replace(/^```svg\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

    if (!svg.startsWith('<svg') && !svg.startsWith('<?xml')) {
      console.warn('[Generate] Warning: SVG extraction may have failed');
    }

    // プロジェクトを自動保存
    const projectId = Date.now().toString();
    fs.writeFileSync(
      path.join(projectsDir, `${projectId}.json`),
      JSON.stringify({ id: projectId, name: storeName, concept: conceptText, svg, createdAt: new Date().toISOString() })
    );
    console.log(`[Save] Project saved: ${projectId}`);

    res.json({ svg, projectId, success: true });

  } catch (err) {
    console.error('[Generate Error]', err.message);
    res.status(500).json({ error: err.message, success: false });
  }
});

// ========== POST /api/export-png (廃止：フロントエンドのCanvas APIに移行) ==========
// PNG変換はブラウザ側で行うため、このエンドポイントは使用しない
app.post('/api/export-png', (req, res) => {
  res.status(410).json({ error: 'PNG変換はブラウザ側で処理します。' });
});

// ========== 起動 ==========
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('');
  console.log('🎵 ================================');
  console.log('   Store Layout Generator 起動中！');
  console.log(`   http://localhost:${PORT}`);
  console.log('🎵 ================================');
  console.log('');
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn('⚠️  警告: ANTHROPIC_API_KEY が設定されていません。');
    console.warn('   .env ファイルに ANTHROPIC_API_KEY=sk-... を追記してください。');
  }
});
