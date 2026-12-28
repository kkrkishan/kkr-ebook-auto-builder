const fs = require('fs');
const path = require('path');
const Handlebars = require('handlebars');
const puppeteer = require('puppeteer');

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
  const templateSource = fs.readFileSync(templatePath, 'utf-8');
  const stylesContent = fs.readFileSync(stylesPath, 'utf-8');

  const template = Handlebars.compile(templateSource);
  const finalHtml = template({
    ...bookData,
    styles: stylesContent
  });

  const baseName = bookData.outputBaseName || 'sample-ebook';
  const htmlOutputPath = path.join(outputDir, `${baseName}.html`);
  const pdfOutputPath = path.join(outputDir, `${baseName}.pdf`);

  // 1. Save Standalone HTML
  fs.writeFileSync(htmlOutputPath, finalHtml, 'utf-8');
  console.log(`✅ Standalone HTML taiyar: ${htmlOutputPath}`);

  // 2. Compile PDF via Puppeteer (Headless Chromium)
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    await page.setContent(finalHtml, { waitUntil: 'networkidle0' });
    await page.evaluateHandle('document.fonts.ready');

    await page.pdf({
      path: pdfOutputPath,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      margin: {
        top: '18mm',
        bottom: '18mm',
        left: '14mm',
        right: '14mm'
      },
      headerTemplate: `
        <div style="width:100%; font-size:8px; color:#64748b; padding:0 14mm; display:flex; justify-content:space-between; font-family:'Noto Sans Devanagari', sans-serif;">
          <span>${bookData.paperCode || ''}</span>
          <span>KKR Education | www.kkreducation.in</span>
        </div>
      `,
      footerTemplate: `
        <div style="width:100%; font-size:8px; color:#64748b; padding:0 14mm; display:flex; justify-content:space-between; font-family:'Noto Sans Devanagari', sans-serif;">
          <span>© 2026 KKR Education (www.kkreducation.in)</span>
          <span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span>
        </div>
      `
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
