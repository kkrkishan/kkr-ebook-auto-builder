# KKR Education — Automated E-Book Builder (GitHub Actions)

यह रिपॉजिटरी बिना किसी लोकल सॉफ्टवेयर इंस्टॉलेशन के, सीधे **GitHub Actions** के क्लाउड सर्वर पर **Handlebars + CSS Paged Media + Puppeteer** की मदद से हिंदी ई-बुक की **PDF और Standalone HTML** दोनों फाइलें अपने-आप बनाती है।

## इस्तेमाल कैसे करें (सिर्फ 3 स्टेप)

1. **GitHub पर नई रिपॉजिटरी बनाएँ:** `github.com/new` पर जाएँ (नाम रखें `kkr-ebook-auto-builder`) और **Create repository** पर क्लिक करें।
2. **फ़ाइलें अपलोड करें:** इस ZIP फ़ाइल को अपने कंप्यूटर में Extract करें और इसके अंदर की सभी फाइलें (`.github` फ़ोल्डर सहित) अपनी GitHub रिपॉजिटरी में **Add file → Upload files** से अपलोड करके **Commit changes** कर दें।
3. **तैयार PDF व HTML डाउनलोड करें:** रिपॉजिटरी के ऊपर **Actions** टैब पर क्लिक करें → लेटेस्ट रन (`Build KKR E-Book`) खोलें → नीचे **Artifacts** सेक्शन में `kkr-ebook-output` पर क्लिक करके तैयार **PDF + HTML** डाउनलोड कर लें।

## नया कंटेंट कैसे जोड़ें?
बस `book-data.json` फाइल को एडिट करके **Commit** कर दें — GitHub Actions अपने-आप नई PDF और HTML बनाकर तैयार कर देगा।

## मास्टर ई-बुक स्किल्स (`.agents/skills/`)
इस रिपॉज़िटरी में चार क्रॉस-टूल स्किल्स शामिल हैं जो Antigravity, Gemini, Gemini CLI, Claude Code, Codex और Cursor के साथ काम करती हैं:
- **`kkr-exam-ebook-builder`** (`.agents/skills/kkr-exam-ebook-builder/SKILL.md`): SLM/PYQ सत्यापन, 8-भाग सामग्री संरचना, शब्द-सीमा, SVG आरेख, तालिका बॉर्डर और `build.js` के स्वचालित QA ऑडिट नियम तय करती है।
- **`kkr-ebook-auditor`** (`.agents/skills/kkr-ebook-auditor/SKILL.md`): सभी VMOU विषयों के लिए Subject-Specific Academic Audit, 100-अंकीय स्कोरिंग, Change Log, शब्द-सीमा व `build.js` QA गेट और PDF/SVG विज़ुअल ऑडिट नियम लागू करती है।
- **`kkr-ebook-auto-scheduler`** (`.agents/skills/kkr-ebook-auto-scheduler/SKILL.md`): 1-घंटे के अंतराल या क्रमिक बैच मोड में एक बार में 1 पेपर ऑटो-बिल्ड व Google Drive सिंक को ऑर्केस्ट्रेट करती है।
- **`kkr-colab-ebook-orchestrator`** (`.agents/skills/kkr-colab-ebook-orchestrator/SKILL.md`): Google Colab (`colab-mcp`), Antigravity और `kkr-ebook-auto-builder` के बीच SLM/PYQ डाउनलोड, स्कैन/फ़ॉन्ट डिकोडिंग, 8-भाग असेंबली, SHA-256 ट्रांसफ़र और PDF/HTML विज़ुअल ऑडिट की संपूर्ण पाइपलाइन चलाती है।
