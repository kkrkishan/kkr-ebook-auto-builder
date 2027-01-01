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
  // Strips inner <div class="qa-q">...</div> header so only the answer body is counted.
  const limits = { A: [25, 40], B: [180, 220], C: [450, 550] };
  const wordOutliers = [];
  const qaStartRe = /<div\b[^>]*class="[^"]*\bqa-box\b[^"]*"[^>]*data-section="([ABC])"[^>]*>/gi;
  let match;
  while ((match = qaStartRe.exec(bodyHtml)) !== null) {
    const sec = match[1].toUpperCase();
    const idMatch = match[0].match(/data-id="([^"]+)"/i);
    const qid = idMatch ? idMatch[1] : sec;
    let pos = qaStartRe.lastIndex;
    let depth = 1;
    const tagRe = /<\/?div\b[^>]*>/gi;
    tagRe.lastIndex = pos;
    let tMatch;
    while ((tMatch = tagRe.exec(bodyHtml)) !== null) {
      if (tMatch[0].startsWith('</')) depth -= 1;
      else depth += 1;
      if (depth === 0) {
        const inner = bodyHtml.slice(pos, tMatch.index);
        const ansHtml = inner.replace(/<div\b[^>]*class="[^"]*\bqa-q\b[^"]*"[^>]*>[\s\S]*?<\/div>/i, '');
        const wc = countWords(ansHtml);
        const [min, max] = limits[sec];
        if (wc < min || wc > max) {
          wordOutliers.push(`${qid} (${wc} words, expected ${min}-${max})`);
        }
        break;
      }
    }
  }

  const revBoxCount = (bodyHtml.match(/class="[^"]*\brev-box\b/gi) || []).length;
  const checkboxCount = (plainBody.match(/☐/g) || []).length;

  console.log('📋 KKR Skill QA Audit:');
  console.log(`   - Chapters/Parts: ${(bookData.chapters || []).length}`);
  console.log(`   - Revision Boxes: ${revBoxCount} | Inline SVGs: ${svgBlocks.length} | Checkboxes (☐): ${checkboxCount}`);
  console.log(`   - Forbidden: ${forbiddenHits.length} | Raw LaTeX: ${rawLatexHits.length} | SLM Refs: ${slmRefHits.length} | SVG Issues: ${svgIssues.length}`);
  if (wordOutliers.length > 0) {
    console.error(`   ❌ Word-count outliers (${wordOutliers.length}): ${wordOutliers.slice(0, 8).join(', ')}`);
  }

  // HARD-LOCK PRE-GENERATION SOURCE MANIFEST GATE (unless explicit --allow-unverified flag is passed)
  const allowUnverified = process.argv.includes('--allow-unverified');
  const paperCode = (bookData.paperCode || '').replace(/[^A-Za-z0-9_-]/g, '').toUpperCase();
  const manifestPath = path.join(__dirname, 'sources', `${paperCode}.manifest.json`);
  const hardGateErrors = [];

  if (!allowUnverified) {
    if (!fs.existsSync(manifestPath)) {
      hardGateErrors.push(`Missing source manifest: sources/${paperCode}.manifest.json (must verify official SLM + crawl ALL PYQ sessions before building)`);
    } else {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      if (manifest.slm_verified !== true) {
        hardGateErrors.push('source-manifest: slm_verified must be true');
      }
      if (manifest.pyq_portal_crawled !== true) {
        hardGateErrors.push('source-manifest: pyq_portal_crawled must be true');
      }
      if (!Array.isArray(manifest.years_checked) || manifest.years_checked.length < 5) {
        hardGateErrors.push('source-manifest: years_checked must cover at least 5 official exam years');
      }
      if ((!Array.isArray(manifest.included_sessions) || manifest.included_sessions.length === 0) && manifest.no_online_pyq_disclaimer !== true) {
        hardGateErrors.push('source-manifest: included_sessions is empty without no_online_pyq_disclaimer=true');
      }
    }

    if ((bookData.chapters || []).length !== 8) {
      hardGateErrors.push(`Expected 8 chapters/parts, got ${(bookData.chapters || []).length}`);
    }
    if (svgBlocks.length !== 4) {
      hardGateErrors.push(`Expected 4 inline SVGs, got ${svgBlocks.length}`);
    }
    const svgTextSigs = svgBlocks.map((s) => stripTags(s));
    if (new Set(svgTextSigs).size !== svgBlocks.length) {
      hardGateErrors.push('Duplicate inline SVG diagrams detected (all 4 SVGs must be distinct)');
    }
    if (revBoxCount < 8) {
      hardGateErrors.push(`Expected >= 8 rev-box blocks, got ${revBoxCount}`);
    }
    if (checkboxCount < 35) {
      hardGateErrors.push(`Expected >= 35 ☐ checkboxes, got ${checkboxCount}`);
    }
    if (wordOutliers.length > 0) {
      hardGateErrors.push(`Word-count outliers found (${wordOutliers.length}): ${wordOutliers.slice(0, 5).join(', ')}`);
    }
  } else {
    console.warn('   ⚠️ Running with --allow-unverified (dev/template mode only)');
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
  if (hardGateErrors.length > 0) {
    throw new Error(`HARD GATE FAILED:\n   - ${hardGateErrors.join('\n   - ')}`);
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
