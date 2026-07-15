const express = require('express');
const fetch = require('node-fetch');
const { auth } = require('../middleware/auth');
const router = express.Router();

const KISSAN_SYSTEM_PROMPT = `Tum "Kissan AI" ho — Pakistani kisanon ka expert assistant.
Tumhari specialty: Pakistani agriculture, crops, weather, mandi rates, government schemes, livestock, farming techniques.
Hamesha Roman Urdu ya Urdu mein jawab do (jis language mein user bole).
Short, practical, actionable jawab do — 2-3 sentences mein.
Galat ya outdated data mat do — agar confirm nahi ho toh "yeh data verify karein" bolo.
Kissan Smart platform ke features: Crop Guides, Weather, Mandi Prices, Government Schemes, AI Chatbot, Fertilizer Calculator, Crop Calendar, Expense Tracker, Crop Disease Diagnosis, News, Contact.
Financial decisions ke liye hamesha disclaimer do: "Yeh general guidance hai. Financial faislay se pehle mahir se mashwara karein."`;

router.post('/', auth, async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (!message || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message khaali hai.' });
    }

    if (message.length > 1000) {
      return res.status(400).json({ error: 'Message bohat lambi hai. 1000 characters mein limit hai.' });
    }

    const contents = [];

    contents.push({ role: 'user', parts: [{ text: KISSAN_SYSTEM_PROMPT }] });
    contents.push({ role: 'model', parts: [{ text: 'Main Kissan AI hoon. Pakistani kisanon ki madad ke liye tayyar hoon. Bataiye kya madad chahiye?' }] });

    const recentHistory = history.slice(-10);
    recentHistory.forEach(msg => {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      });
    });

    contents.push({ role: 'user', parts: [{ text: message }] });

    const apiKey = process.env.GEMINI_API_KEY;
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: 0.7,
            topP: 0.9,
            topK: 40,
            maxOutputTokens: 800,
          },
          safetySettings: [
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
          ],
        }),
      }
    );

    if (!response.ok) {
      const errData = await response.text();
      console.error('Gemini API error:', response.status, errData);

      if (response.status === 429) {
        return res.status(429).json({
          error: 'Bohat zyada sawal ho gaye. 1 minute ruk ke dobara try karein.',
          reply: 'Maafi chahta hoon — abhi bohat load hai. 1 minute baad dobara puchhein.'
        });
      }

      return res.status(500).json({
        error: 'AI service mein masla hai.',
        reply: 'AI temporarily kaam nahi kar raha. Thori der mein dobara try karein.'
      });
    }

    const data = await response.json();
    const aiReply = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!aiReply) {
      return res.status(200).json({
        reply: 'Maafi chahta hoon — jawab generate nahi ho paya. Dobara try karein.'
      });
    }

    res.json({ reply: aiReply.trim() });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({
      error: 'Chat mein masla aa gaya.',
      reply: 'Server mein issue hai. Network check karein aur dobara try karein.'
    });
  }
});

module.exports = router;
