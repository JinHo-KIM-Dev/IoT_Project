const express = require("express");        // 웹서버 도구
const router = express.Router();           // 주소 묶음
const DHT11 = require("../models/DHT11");  // 센서 모델

// LED 제어 (웹·안드로이드 공용)
router.post("/led", (req, res) => {
  const on = req.body.flag === "on";       // on인지 확인
  const client = req.app.get("mqtt");      // app.js의 MQTT 연결 재사용
  client.publish("led", on ? "1" : "2");   // 1=켜기, 2=끄기
  res.json({ led: on ? "on" : "off" });    // 결과 응답
});

// 최근 센서 기록 10개 (안드로이드용)
router.post("/device", async (req, res) => {
  if (req.body.sensor !== "dht11") return res.json([]);  // 다른 센서는 빈 목록
  try {
    const list = await DHT11.find().sort({ created_at: -1 }).limit(10); // 최신순 10개
    res.json(list.map((d) => ({
      tmp: d.tmp,                                        // 온도
      hum: d.hum,                                        // 습도
      created_at: d.created_at.toLocaleString("ko-KR"),  // PC 시간대로 표시
    })));
  } catch (err) {
    res.status(500).json({ message: err.message });      // DB 오류 응답
  }
});

module.exports = router;