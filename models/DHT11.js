const mongoose = require("mongoose");            // MongoDB 도구

const DHT11Schema = new mongoose.Schema({        // 저장 형식
  tmp: { type: Number, required: true },         // 온도
  hum: { type: Number, required: true },         // 습도
  created_at: { type: Date, default: Date.now }, // 저장 시각(자동)
});

module.exports = mongoose.model("DHT11", DHT11Schema); // 다른 파일에서 쓰도록 내보냄