
/* RNG Tech Match Challenge - Vanilla JavaScript */
"use strict";

// ===============================
// GAME SETTINGS
// ===============================

const GAME_TIME = 30;
const POINTS_PER_PAIR = 100;
const STORAGE_KEY = "rng_tech_challenge_played_v1";

const ACCESSORIES = ["🔋", "🎧", "🔌", "📱", "⌚", "🔊"];

const $ = (id) => document.getElementById(id);
const screens = document.querySelectorAll(".screen");

// ===============================
// GAME VARIABLES
// ===============================

let playerNumber = "";
let deck = [];

let firstPick = null;
let secondPick = null;

let matchedPairs = 0;
let score = 0;

let secondsLeft = GAME_TIME;
let timerId = null;

let gameActive = false;
let locked = false;

let gameStartedAt = 0;
let finishedTime = 0;


// ===============================
// SCREEN NAVIGATION
// ===============================

function showScreen(id) {
  screens.forEach(screen => {
    screen.classList.toggle("active", screen.id === id);
  });
}


// ===============================
// MOBILE NUMBER VALIDATION
// ===============================

function normalizeSriLankanNumber(raw) {

  let value = raw.replace(/[\s()-]/g, "");

  if (value.startsWith("+94")) {
    value = value.slice(3);
  } else if (value.startsWith("94")) {
    value = value.slice(2);
  }

  if (/^07\d{8}$/.test(value)) {
    value = value.slice(1);
  }

  return /^7\d{8}$/.test(value) ? "+94" + value : null;
}


// ===============================
// PLAYER REGISTRATION STORAGE
// ===============================

function getPlayedNumbers() {

  try {
    const data = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    return Array.isArray(data) ? data : [];

  } catch {
    return [];
  }
}


function hasPlayed(number) {

  return getPlayedNumbers().includes(number);

}


function markPlayed(number) {

  const played = getPlayedNumbers();

  if (played.includes(number)) {
    return false;
  }

  played.push(number);

  try {

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(played)
    );

    return true;

  } catch {

    return false;

  }
}


// ===============================
// PLAY NOW BUTTON
// ===============================

$("playNow").addEventListener("click", () => {

  $("mobile").value = "";
  $("agree").checked = false;
  $("registerError").textContent = "";

  showScreen("register");

  $("mobile").focus();

});


// ===============================
// BACK / OTHER SCREEN BUTTONS
// ===============================

document.querySelectorAll("[data-go]").forEach(button => {

  button.addEventListener("click", () => {

    showScreen(button.dataset.go);

  });

});


// ===============================
// REGISTRATION FORM
// START GAME DIRECTLY AFTER REGISTRATION
// ===============================

$("registrationForm").addEventListener("submit", event => {

  event.preventDefault();

  const number = normalizeSriLankanNumber(
    $("mobile").value
  );

  const error = $("registerError");

  error.textContent = "";

  // Validate mobile number
  if (!number) {

    error.textContent =
      "Please enter a valid Sri Lankan mobile number.";

    return;

  }

  // Check terms acceptance
  if (!$("agree").checked) {

    error.textContent =
      "Please accept the campaign terms to continue.";

    return;

  }

  // Check whether the number has already played
  if (hasPlayed(number)) {

    showScreen("already");

    return;

  }

  // Save player number
  playerNumber = number;

  // Register the attempt before starting the game
  if (!markPlayed(playerNumber)) {

    error.textContent =
      "Could not save your attempt. Please enable browser storage.";

    return;

  }

  // Start game directly
  initializeGame();

  showScreen("game");

  startTimer();

});


// ===============================
// SHUFFLE CARDS
// ===============================

function shuffle(array) {

  for (let i = array.length - 1; i > 0; i--) {

    const j = Math.floor(Math.random() * (i + 1));

    [array[i], array[j]] = [
      array[j],
      array[i]
    ];

  }

  return array;

}


// ===============================
// INITIALIZE GAME
// ===============================

function initializeGame() {

  clearInterval(timerId);

  deck = shuffle(

    ACCESSORIES.flatMap((icon, pair) => [

      {
        id: `${pair}-a`,
        icon,
        matched: false
      },

      {
        id: `${pair}-b`,
        icon,
        matched: false
      }

    ])

  );

  firstPick = null;
  secondPick = null;

  matchedPairs = 0;
  score = 0;

  secondsLeft = GAME_TIME;

  gameActive = true;
  locked = false;

  gameStartedAt = Date.now();

  $("timer").textContent = secondsLeft;

  $("timerBox").classList.remove("warning");

  updateStats();

  renderCards();

}


// ===============================
// DISPLAY GAME CARDS
// ===============================


function renderCards() {
  const grid = $("gameGrid");

  grid.replaceChildren();

  deck.forEach((card, index) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "game-card";

    button.setAttribute(
      "aria-label",
      `Hidden card ${index + 1}`
    );

    button.innerHTML = `
      <span class="card-inner">
        <span class="face back">RNG</span>
        <span class="face front">${card.icon}</span>
      </span>
    `;

    button.addEventListener("click", function () {
      flipCard(index, button);
    });

    grid.appendChild(button);
  });
}



// ===============================
// CARD MATCHING LOGIC
// ===============================

function flipCard(index, element) {

  if (
    !gameActive ||
    locked ||
    deck[index].matched ||
    element.classList.contains("flipped")
  ) {

    return;

  }

  element.classList.add("flipped");

  element.setAttribute(
    "aria-label",
    deck[index].icon
  );

  const pick = {

    index,
    element,
    icon: deck[index].icon

  };

  if (!firstPick) {

    firstPick = pick;

    return;

  }

  secondPick = pick;

  locked = true;

  // Matching cards
  if (firstPick.icon === secondPick.icon) {

    deck[firstPick.index].matched = true;

    deck[secondPick.index].matched = true;

    firstPick.element.classList.add("matched");

    secondPick.element.classList.add("matched");

    firstPick.element.disabled = true;

    secondPick.element.disabled = true;

    matchedPairs++;

    score += POINTS_PER_PAIR;

    updateStats();

    firstPick = null;
    secondPick = null;

    locked = false;

    // All pairs matched
    if (matchedPairs === ACCESSORIES.length) {

      endGame(true);

    }

  } else {

    // Non-matching cards
    const first = firstPick;
    const second = secondPick;

    window.setTimeout(() => {

      if (gameActive) {

        first.element.classList.remove("flipped");

        second.element.classList.remove("flipped");

        first.element.setAttribute(
          "aria-label",
          "Hidden card"
        );

        second.element.setAttribute(
          "aria-label",
          "Hidden card"
        );

      }

      firstPick = null;
      secondPick = null;

      locked = false;

    }, 850);

  }

}


// ===============================
// UPDATE SCORE AND PAIRS
// ===============================

function updateStats() {

  $("pairs").textContent =
    `${matchedPairs} / 6`;

  $("score").textContent = score;

}


// ===============================
// GAME TIMER
// ===============================

function startTimer() {

  timerId = window.setInterval(() => {

    if (!gameActive) {
      return;
    }

    secondsLeft = Math.max(
      0,
      secondsLeft - 1
    );

    $("timer").textContent = secondsLeft;

    if (secondsLeft <= 10) {

      $("timerBox").classList.add("warning");

    }

    if (secondsLeft === 0) {

      endGame(false);

    }

  }, 1000);

}


// ===============================
// END GAME
// ===============================

function endGame(completed) {

  if (!gameActive) {
    return;
  }

  gameActive = false;

  locked = true;

  clearInterval(timerId);

  finishedTime = Math.min(
    GAME_TIME,
    Math.floor(
      (Date.now() - gameStartedAt) / 1000
    )
  );

  $("resultEmoji").textContent =
    completed ? "🏆" : "⏰";

  $("resultTitle").textContent =
    completed
      ? "Amazing! You did it!"
      : "Time's up!";

  $("resultMessage").textContent =
    completed
      ? "You matched all six pairs. Fantastic performance!"
      : "Great effort! Thanks for taking the RNG challenge.";

  $("finalScore").textContent = score;

  $("finalPairs").textContent =
    `${matchedPairs} / 6`;

  $("finalTime").textContent =
    `${finishedTime} sec`;

  showScreen("result");

}


// ===============================
// WHATSAPP SHARE
// ===============================

$("share").addEventListener("click", () => {

  const message =
    `I just played the RNG Tech Match Challenge! 🎮\n\n` +
    `My score: ${score} points 🏆\n` +
    `Matched pairs: ${matchedPairs}/6\n\n` +
    `Can you beat my score?`;

  window.open(
    `https://wa.me/?text=${encodeURIComponent(message)}`,
    "_blank",
    "noopener,noreferrer"
  );

});


// ===============================
// FINISH BUTTON
// ===============================

$("finish").addEventListener("click", () => {

  clearInterval(timerId);

  gameActive = false;

  showScreen("welcome");

});


// ===============================
// PREVENT ACCIDENTAL EXIT
// DURING ACTIVE GAME
// ===============================

window.addEventListener("beforeunload", event => {

  if (gameActive) {

    event.preventDefault();

    event.returnValue = "";

  }

});
