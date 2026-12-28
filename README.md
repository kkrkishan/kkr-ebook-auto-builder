# KKR Education — Automated E-Book Builder (GitHub Actions)

यह रिपॉजिटरी बिना किसी लोकल सॉफ्टवेयर इंस्टॉलेशन के, सीधे **GitHub Actions** के क्लाउड सर्वर पर **Handlebars + CSS Paged Media + Puppeteer** की मदद से हिंदी ई-बुक की **PDF और Standalone HTML** दोनों फाइलें अपने-आप बनाती है।

## इस्तेमाल कैसे करें (सिर्फ 3 स्टेप)

1. **GitHub पर नई रिपॉजिटरी बनाएँ:** `github.com/new` पर जाएँ (नाम रखें `kkr-ebook-auto-builder`) और **Create repository** पर क्लिक करें।
2. **फ़ाइलें अपलोड करें:** इस ZIP फ़ाइल को अपने कंप्यूटर में Extract करें और इसके अंदर की सभी फाइलें (`.github` फ़ोल्डर सहित) अपनी GitHub रिपॉजिटरी में **Add file → Upload files** से अपलोड करके **Commit changes** कर दें।
3. **तैयार PDF व HTML डाउनलोड करें:** रिपॉजिटरी के ऊपर **Actions** टैब पर क्लिक करें → लेटेस्ट रन (`Build KKR E-Book`) खोलें → नीचे **Artifacts** सेक्शन में `kkr-ebook-output` पर क्लिक करके तैयार **PDF + HTML** डाउनलोड कर लें।

## नया कंटेंट कैसे जोड़ें?
बस `book-data.json` फाइल को एडिट करके **Commit** कर दें — GitHub Actions अपने-आप नई PDF और HTML बनाकर तैयार कर देगा।

## मास्टर ई-बुक स्किल (`kkr-exam-ebook-builder`)
इस रिपॉज़िटरी में `.agents/skills/kkr-exam-ebook-builder/SKILL.md` शामिल है, जो SLM/PYQ सत्यापन, 8-भाग सामग्री संरचना, शब्द-सीमा, SVG आरेख, तालिका बॉर्डर और `build.js` के स्वचालित QA ऑडिट नियम तय करती है।
