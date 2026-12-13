require("dotenv").config();

const express = require("express");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const { rateLimit } = require("express-rate-limit");
const { createClient } = require("@supabase/supabase-js");
const app = express();
const PORT = process.env.PORT || 3000;
if (!process.env.SUPABASE_URL ||
    !process.env.SUPABASE_SECRET_KEY) {
  throw new Error("Supabase configuration is missing.");
}

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
);
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "responses.json");

if (!process.env.SESSION_SECRET ||
    !process.env.ADMIN_PASSWORD_HASH ||
    !process.env.ADMIN_USERNAME ||
    process.env.ADMIN_PASSWORD_HASH === "CHANGE_ME") {
  throw new Error("Admin security configuration is missing.");
}

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, "[]", "utf8");
}

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.use(session({
  name: "survey_admin_session",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 30 * 60 * 1000
  }
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Try again later."
  }
});
const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many submissions. Try again later."
  }
});
function requireAdmin(req, res, next) {
  if (!req.session || req.session.isAdmin !== true) {
    return res.status(401).json({
      success: false,
      message: "Admin authentication required."
    });
  }

  next();
}

function readResponses() {
  const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));

  if (!Array.isArray(data)) {
    throw new Error("Invalid response data.");
  }

  return data;
}

const allowedAnswers = {
  q1: ["18–20", "21–23", "24–26", "27 or above"],
  q2: ["Male", "Female", "Prefer not to say"],
  q3: [
    "1st year medical student",
    "2nd year medical student",
    "3rd year medical student",
    "4th year medical student",
    "5th year medical student",
    "6th year medical student",
    "MD Trainee / Resident",
    "Medical Specialist",
    "Medical Subspecialist / Consultant",
    "Intern",
    "Other"
  ],
  q4: ["Yes", "No"],
  q5: ["ChatGPT", "Google Gemini", "Microsoft Copilot", "Other", "I do not use AI tools"],
  q6: ["Daily", "Several times a week", "Once a week", "Rarely", "Never"],
  q7: [
    "Understanding medical concepts",
    "Exam preparation",
    "Summarizing medical texts",
    "Clinical case discussions",
    "Research and writing",
    "Other",
    "I do not use AI tools"
  ],
  q8: ["Very helpful", "Helpful", "Neutral", "Not helpful", "Not sure"],
  q9: ["Yes", "No", "Not sure"],
  q10: ["Always", "Often", "Sometimes", "Never", "I do not use AI tools"],
  q11: ["Yes", "No"],
  q12: ["Yes", "No", "Not sure"]
};

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/api/status", (req, res) => {
  res.json({
    status: "running",
    project: "AI Medical Education Survey"
  });
});
app.post("/api/submit", submitLimiter, async (req, res) => {
  const answers = req.body;

  if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
    return res.status(400).json({
      success: false,
      message: "Invalid survey data."
    });
  }

  const requiredQuestions = Array.from(
    { length: 12 },
    (_, index) => `q${index + 1}`
  );

  const validAnswers = requiredQuestions.every(
    key =>
      typeof answers[key] === "string" &&
      answers[key].trim().length > 0 &&
      answers[key].length <= 200 &&
      allowedAnswers[key].includes(answers[key])
  );

  if (!validAnswers) {
    return res.status(400).json({
      success: false,
      message: "One or more answers are missing or invalid."
    });
  }

  try {
    const { randomUUID } = require("crypto");
    const id = randomUUID();
    const submittedAt = new Date().toISOString();

    const { error } = await supabase
      .from("survey_responses")
      .insert({
        id,
        submitted_at: submittedAt,
        answers
      });

    if (error) {
      console.error("Supabase save error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Could not save response."
      });
    }

    return res.status(201).json({
      success: true,
      message: "Response saved successfully."
    });

  } catch (error) {
    console.error("Save error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not save response."
    });
  }
});

app.post("/api/admin/login", loginLimiter, async (req, res) => {
  const { username, password } = req.body || {};

  if (typeof username !== "string" ||
      typeof password !== "string" ||
      username.length > 100 ||
      password.length > 200) {
    return res.status(400).json({
      success: false,
      message: "Invalid login details."
    });
  }

  const usernameValid = username === process.env.ADMIN_USERNAME;
  const passwordValid = await bcrypt.compare(
    password,
    process.env.ADMIN_PASSWORD_HASH
  );

  if (!usernameValid || !passwordValid) {
    return res.status(401).json({
      success: false,
      message: "Incorrect username or password."
    });
  }

  req.session.regenerate(error => {
    if (error) {
      return res.status(500).json({
        success: false,
        message: "Could not create admin session."
      });
    }

    req.session.isAdmin = true;

    req.session.save(error => {
      if (error) {
        return res.status(500).json({
          success: false,
          message: "Could not save admin session."
        });
      }

      res.json({
        success: true,
        message: "Admin login successful."
      });
    });
  });
});

app.get("/api/admin/me", requireAdmin, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    success: true,
    username: process.env.ADMIN_USERNAME
  });
});

app.get("/api/admin/responses", requireAdmin, async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const { data, error } = await supabase
      .from("survey_responses")
      .select("id, submitted_at, answers")
      .order("submitted_at", { ascending: false });

    if (error) {
      console.error("Supabase read error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Could not read survey responses."
      });
    }

    const responses = data.map(row => ({
      id: row.id,
      submittedAt: row.submitted_at,
      answers: row.answers
    }));

    return res.json({
      success: true,
      total: responses.length,
      responses
    });

  } catch (error) {
    console.error("Read error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not read survey responses."
    });
  }
});

app.post("/api/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy(error => {
    if (error) {
      return res.status(500).json({
        success: false,
        message: "Logout failed."
      });
    }

    res.clearCookie("survey_admin_session", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict"
    });

    res.json({
      success: true,
      message: "Logged out successfully."
    });
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Survey server running on port ${PORT}`);
});
