const express = require("express");
const router = express.Router();
const { getGlobalLeaderboard, getStreakLeaderboard } = require("../controllers/leaderboardController");

// GET /api/leaderboard  – public global leaderboard
router.get("/", getGlobalLeaderboard);

// GET /api/leaderboard/streaks  – public reading streak leaderboard
router.get("/streaks", getStreakLeaderboard);

module.exports = router;
