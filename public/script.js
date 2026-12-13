
const consent = document.getElementById("consent");
const startBtn = document.getElementById("startBtn");
const surveySection = document.getElementById("surveySection");
const questionsContainer = document.getElementById("questionsContainer");
const surveyForm = document.getElementById("surveyForm");

consent.addEventListener("change", () => {
  startBtn.disabled = !consent.checked;
});

const questions = [
  {
    title: "1. What is your age group?",
    options: ["18–20", "21–23", "24–26", "27 or above"]
  },
  {
    title: "2. What is your gender?",
    options: ["Male", "Female", "Prefer not to say"]
  },
  {
    title: "3. What is your current academic or professional level?",
    options: [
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
    ]
  },
  {
    title: "4. Have you ever used AI tools for medical education?",
    options: ["Yes", "No"]
  },
  {
    title: "5. Which AI tool do you use most often?",
    options: ["ChatGPT", "Google Gemini", "Microsoft Copilot", "Other", "I do not use AI tools"]
  },
  {
    title: "6. How often do you use AI tools?",
    options: ["Daily", "Several times a week", "Once a week", "Rarely", "Never"]
  },
  {
    title: "7. For what purpose do you mainly use AI tools?",
    options: ["Understanding medical concepts", "Exam preparation", "Summarizing medical texts", "Clinical case discussions", "Research and writing", "Other", "I do not use AI tools"]
  },
  {
    title: "8. How helpful do you find AI tools in medical education?",
    options: ["Very helpful", "Helpful", "Neutral", "Not helpful", "Not sure"]
  },
  {
    title: "9. Are you aware that AI tools can provide inaccurate medical information?",
    options: ["Yes", "No", "Not sure"]
  },
  {
    title: "10. Do you verify AI-generated medical information using textbooks, lecturers, or trusted medical sources?",
    options: ["Always", "Often", "Sometimes", "Never", "I do not use AI tools"]
  },
  {
    title: "11. Have you received any formal training on the use of AI in medical education?",
    options: ["Yes", "No"]
  },
  {
    title: "12. Would you like your medical faculty to provide formal training on AI tools?",
    options: ["Yes", "No", "Not sure"]
  }
];

function renderQuestions() {
  questionsContainer.innerHTML = "";

  questions.forEach((question, index) => {
    const card = document.createElement("div");
    card.className = "question-card";

    const heading = document.createElement("h3");
    heading.textContent = question.title;
    card.appendChild(heading);

    question.options.forEach((option) => {
      const label = document.createElement("label");
      label.className = "answer-option";

      const input = document.createElement("input");
      input.type = "radio";
      input.name = `q${index + 1}`;
      input.value = option;
      input.required = true;

      const span = document.createElement("span");
      span.textContent = option;

      label.appendChild(input);
      label.appendChild(span);
      card.appendChild(label);
    });

    questionsContainer.appendChild(card);
  });
}

startBtn.addEventListener("click", () => {
  if (!consent.checked) return;

  surveySection.hidden = false;
  renderQuestions();

  surveySection.scrollIntoView({ behavior: "smooth" });
  startBtn.disabled = true;
});

surveyForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!surveyForm.reportValidity()) return;

  const formData = new FormData(surveyForm);
  const answers = {};

  questions.forEach((question, index) => {
    answers[`q${index + 1}`] = formData.get(`q${index + 1}`);
  });

  const submitButton = surveyForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Submitting...";

  try {
    const response = await fetch("/api/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(answers)
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Submission failed.");
    }

    alert("Thank you! Your response has been saved successfully.");

    surveyForm.reset();
    surveySection.hidden = true;
    consent.checked = false;
    startBtn.disabled = true;

  } catch (error) {
    alert(error.message || "Network error. Please try again.");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Submit Survey";
  }
});
