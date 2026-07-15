const express = require('express');
const fetch = require('node-fetch');
const router = express.Router();

const WEATHER_ADVICE = {
  clear: 'Aaj mausam saaf hai. Irrigation aur field kaam ke liye best din hai.',
  clouds: 'Baadal hain. Barish ka imkan hai — paani ki zaroorat check karein.',
  rain: 'Barish ho rahi hai. Fasal ki hifazat karein — drainage ensure karein.',
  drizzle: 'Halki barish hai. Fertilizer lagana avoid karein.',
  thunderstorm: 'Tufan hai! Khet mein na jaayein. Bijli se bachao ke upay karein.',
  snow: 'Barf gir rahi hai. Fasal ko cover karein — crop damage ka khatra hai.',
  mist: 'Dhuaan / dhund hai. Visibility kam hai — driving se bacho.',
  fog: 'Keht hai. Subah kaam mein deri ho sakti hai.',
  haze: 'Dhund / pollution hai. Masooron ki suraksha karein.',
};

const getAdvice = (weatherMain) => {
  const key = Object.keys(WEATHER_ADVICE).find(k => weatherMain?.toLowerCase().includes(k));
  return key ? WEATHER_ADVICE[key] : 'Mausam theek hai. Apni fasal ka khayal rakhein.';
};

router.get('/:city', async (req, res) => {
  try {
    const { city } = req.params;
    const apiKey = process.env.OPENWEATHER_API_KEY;

    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`
    );

    if (!response.ok) {
      if (response.status === 404) {
        return res.status(404).json({ error: 'Sheher nahi mila. Sahi naam daalein.' });
      }
      return res.status(response.status).json({ error: 'Weather API se masla hai.' });
    }

    const data = await response.json();

    const weather = {
      city: data.name,
      country: data.sys.country,
      temp: Math.round(data.main.temp),
      feelsLike: Math.round(data.main.feels_like),
      humidity: data.main.humidity,
      windSpeed: Math.round(data.wind.speed * 3.6),
      description: data.weather[0].description,
      main: data.weather[0].main,
      icon: data.weather[0].icon,
      pressure: data.main.pressure,
      visibility: data.visibility,
      sunrise: data.sys.sunrise,
      sunset: data.sys.sunset,
      advice: getAdvice(data.weather[0].main),
    };

    res.json({ weather });
  } catch (error) {
    console.error('Weather error:', error);
    res.status(500).json({ error: 'Weather load nahi ho paya. Network check karein.' });
  }
});

module.exports = router;
