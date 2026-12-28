const fs = require('fs');
const path = require('path');
const Handlebars = require('handlebars');
const puppeteer = require('puppeteer');

// Standard KKR spelling normalization (Section 4 & Section 9)
function normalizeTerms(text) {
  if (!text) return text;
  return text
    .replace(/सामाजीकरण/g, 'सामाजिकरण')
    .replace(/समाजीकरण/g, 'सामाजिकरण')
    .replace(/कॉम्प्ट/g, 'कॉम्टे');
}

function stripTags(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countWords(html) {
  const plain = stripTags(html);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

// KKR Exam E-Book Builder Skill QA Assertions (Sections 1, 3, 4, 5, 9)
function runSkillQaChecks({ bookData, finalHtml, stylesContent }) {
  const bodyMatch = finalHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : finalHtml;
  const plainBody = stripTags(bodyHtml);

  const forbiddenPatterns = [
    /\[जाँच करें\]/g,
    /AI\s*जनरेटेड/gi,
    /AI\s*द्वारा\s*निर्मित/gi,
    /100%\s*गारंटी/g,
    /75%\+?\s*गारंटी/g,
    /विषय-विशेषज्ञ/g,
    /विशेषज्ञों\s*द्वारा\s*सत्यापित/g,
    /अंतिम\s*PDF\s*में/g,
    /शेष\s*इसी\s*प्रकार/g
  ];

  const forbiddenHits = [];
  for (const re of forbiddenPatterns) {
    const m = plainBody.match(re);
    if (m) forbiddenHits.push(...m);
  }

  const rawLatexHits = [];
  for (const re of [/\\frac\{/g, /\$\$/g, /\\alpha\b/g, /\\beta\b/g, /\\sum\b/g]) {
    const m = plainBody.match(re);
    if (m) rawLatexHits.push(...m);
  }

  const slmRefHits = [];
  for (const re of [/SLM\s*के\s*पृष्ठ/g, /आधिकारिक\s*SLM\s*PDF\s*के\s*पृष्ठ/g, /\b(?:MASO\d+|MARM|QHD)\w*\.pdf\b/gi]) {
    const m = plainBody.match(re);
    if (m) slmRefHits.push(...m);
  }

  // Check inline SVGs: no <sub>/<sup> inside <svg>, must have viewBox
  const svgBlocks = bodyHtml.match(/<svg[\s\S]*?<\/svg>/gi) || [];
  const svgIssues = [];
  svgBlocks.forEach((svg, idx) => {
    if (/<(?:sub|sup)\b/i.test(svg)) {
      svgIssues.push(`SVG #${idx + 1}: contains HTML <sub>/<sup> tag (use Unicode instead)`);
    }
    if (!/\bviewBox\s*=/i.test(svg)) {
      svgIssues.push(`SVG #${idx + 1}: missing viewBox attribute`);
    }
  });

  // Check mandatory full-border table CSS
  const hasBorderCollapse = /border-collapse\s*:\s*collapse\s*!important/i.test(stylesContent);
  const hasCellBorder = /border\s*:\s*0\.8pt\s+solid\s+#94a3b8\s*!important/i.test(stylesContent);
  if (!hasBorderCollapse || !hasCellBorder) {
    throw new Error('QA Failed: styles.css is missing mandatory full-border table rules.');
  }

  // Optional word-count check for tagged QA boxes: <div class="qa-box" data-section="A|B|C" data-id="...">
  const limits = { A: [25, 40], B: [180, 220], C: [450, 550] };
  const wordOutliers = [];
  const qaBoxRe = /<div\b[^>]*class="[^"]*\bqa-box\b[^"]*"[^>]*data-section="([ABC])"[^>]*>([\s\S]*?)<\/div>/gi;
  let match;
  while ((match = qaBoxRe.exec(bodyHtml)) !== null) {
    const sec = match[1].toUpperCase();
    const wc = countWords(match[2]);
    const [min, max] = limits[sec];
    if (wc < min || wc > max) {
      wordOutliers.push(`Section ${sec} (${wc} words, expected ${min}-${max})`);
    }
  }

  const revBoxCount = (bodyHtml.match(/class="[^"]*\brev-box\b/gi) || []).length;
  const checkboxCount = (plainBody.match(/☐/g) || []).length;

  console.log('📋 KKR Skill QA Audit:');
  console.log(`   - Chapters/Parts: ${(bookData.chapters || []).length}`);
  console.log(`   - Revision Boxes: ${revBoxCount} | Inline SVGs: ${svgBlocks.length} | Checkboxes (☐): ${checkboxCount}`);
  console.log(`   - Forbidden: ${forbiddenHits.length} | Raw LaTeX: ${rawLatexHits.length} | SLM Refs: ${slmRefHits.length} | SVG Issues: ${svgIssues.length}`);
  if (wordOutliers.length > 0) {
    console.warn(`   ⚠️ Word-count outliers (${wordOutliers.length}): ${wordOutliers.slice(0, 5).join(', ')}`);
  }

  if (forbiddenHits.length > 0) {
    throw new Error(`QA Failed: Forbidden strings found: ${[...new Set(forbiddenHits)].join(', ')}`);
  }
  if (rawLatexHits.length > 0) {
    throw new Error(`QA Failed: Raw LaTeX found: ${[...new Set(rawLatexHits)].join(', ')}`);
  }
  if (slmRefHits.length > 0) {
    throw new Error(`QA Failed: Unwanted SLM page/PDF references found: ${[...new Set(slmRefHits)].join(', ')}`);
  }
  if (svgIssues.length > 0) {
    throw new Error(`QA Failed: ${svgIssues.join('; ')}`);
  }
}

async function buildEbook() {
  console.log('🚀 KKR E-Book Auto-Builder shuru ho raha hai...');

  const dataPath = path.join(__dirname, 'book-data.json');
  const templatePath = path.join(__dirname, 'template.hbs');
  const stylesPath = path.join(__dirname, 'styles.css');
  const outputDir = path.join(__dirname, 'output');

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const bookData = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
  if (Array.isArray(bookData.chapters)) {
    bookData.chapters = bookData.chapters.map((ch) => ({
      ...ch,
      title: normalizeTerms(ch.title),
      summary: normalizeTerms(ch.summary),
      content: normalizeTerms(ch.content)
    }));
  }

  const templateSource = fs.readFileSync(templatePath, 'utf-8');
  const stylesContent = fs.readFileSync(stylesPath, 'utf-8');

  const template = Handlebars.compile(templateSource);
  const finalHtml = template({
    ...bookData,
    styles: stylesContent
  });

  // Run Skill QA Gate before emitting outputs
  runSkillQaChecks({ bookData, finalHtml, stylesContent });

  const baseName = bookData.outputBaseName || 'sample-ebook';
  const htmlOutputPath = path.join(outputDir, `${baseName}.html`);
  const pdfOutputPath = path.join(outputDir, `${baseName}.pdf`);

  // 1. Save Standalone HTML (preserves inline <svg> and responsive screen/print CSS)
  fs.writeFileSync(htmlOutputPath, finalHtml, 'utf-8');
  console.log(`✅ Standalone HTML taiyar: ${htmlOutputPath}`);

  // 2. Compile PDF via Puppeteer (CSS @page margin boxes handle header/footer & hide on @page :first)
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    await page.setContent(finalHtml, { waitUntil: 'load', timeout: 30000 });
    await page.evaluate(() => Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 4000))
    ]));

    await page.pdf({
      path: pdfOutputPath,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false
    });

    console.log(`✅ Print-ready PDF taiyar: ${pdfOutputPath}`);
  } finally {
    await browser.close();
  }
}

buildEbook().catch((err) => {
  console.error('❌ Build fail ho gaya:', err);
  process.exit(1);
});
