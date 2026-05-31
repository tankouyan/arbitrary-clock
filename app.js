const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const STORAGE_KEY = "arbitrary-clock-settings-v1";

const clock = document.querySelector("#clock");
const timeReadout = document.querySelector("#timeReadout");
const dialStyleSelect = document.querySelector("#dialStyle");
const startHourSelect = document.querySelector("#startHour");
const endHourSelect = document.querySelector("#endHour");
const spanRange = document.querySelector("#spanRange");
const spanOutput = document.querySelector("#spanOutput");
const minGapRange = document.querySelector("#minGapRange");
const minGapOutput = document.querySelector("#minGapOutput");
const resetButton = document.querySelector("#resetButton");
const dailyIllustration = document.querySelector("#dailyIllustration");
const timeZoneHalo = document.querySelector("#timeZoneHalo");
const timeZoneFill = document.querySelector("#timeZoneFill");
const timeZoneEdge = document.querySelector("#timeZoneEdge");

const defaultSettings = {
  startHour: "",
  endHour: "",
  span: 120,
  minGap: 4,
  dialStyle: "long-night",
};

const DIAL_STYLES = [
  { value: "long-night", label: "长夜环" },
  { value: "transparent", label: "透明仪器" },
  { value: "cyberpunk", label: "赛博朋克" },
  { value: "swiss", label: "瑞士海报" },
  { value: "astral", label: "天文盘" },
];

let settings = loadSettings();
let angles = [];
let tickElements = [];

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return { ...defaultSettings, ...saved };
  } catch {
    return { ...defaultSettings };
  }
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function hourIndex(hour) {
  return HOURS.indexOf(Number(hour));
}

function distanceForward(startIndex, endIndex) {
  return (endIndex - startIndex + HOURS.length) % HOURS.length;
}

function isSelectedHour(index, selectedGapIndexes) {
  if (!hasActiveSelection()) {
    return false;
  }

  const startIndex = hourIndex(settings.startHour);
  const endIndex = hourIndex(settings.endHour);
  if (index === startIndex || index === endIndex) {
    return true;
  }
  return selectedGapIndexes.includes(index);
}

function hasActiveSelection() {
  return settings.startHour !== "" && settings.endHour !== "" && settings.startHour !== settings.endHour;
}

function getSelectedGapIndexes() {
  if (!hasActiveSelection()) {
    return [];
  }

  const startIndex = hourIndex(settings.startHour);
  const endIndex = hourIndex(settings.endHour);
  const gapCount = Math.max(1, distanceForward(startIndex, endIndex));
  return Array.from({ length: gapCount }, (_, offset) => (startIndex + offset) % HOURS.length);
}

function clampSpan() {
  if (!hasActiveSelection()) {
    spanRange.min = String(settings.minGap);
    spanRange.max = String(360 - settings.minGap);
    spanRange.value = String(settings.span);
    spanOutput.value = `${Math.round(settings.span)}°`;
    minGapRange.value = String(settings.minGap);
    minGapOutput.value = `${settings.minGap}°`;
    return;
  }

  const selectedGaps = getSelectedGapIndexes().length;
  const otherGaps = HOURS.length - selectedGaps;
  const min = selectedGaps * settings.minGap;
  const max = 360 - otherGaps * settings.minGap;

  settings.span = Math.min(max, Math.max(min, Number(settings.span)));
  spanRange.min = String(min);
  spanRange.max = String(max);
  spanRange.value = String(settings.span);
  spanOutput.value = `${Math.round(settings.span)}°`;
  minGapRange.value = String(settings.minGap);
  minGapOutput.value = `${settings.minGap}°`;
}

function calculateAngles() {
  if (!hasActiveSelection()) {
    return HOURS.map((_, index) => index * 30);
  }

  const selectedGapIndexes = getSelectedGapIndexes();
  const selectedGaps = selectedGapIndexes.length;
  const otherGaps = HOURS.length - selectedGaps;
  const selectedGapSize = settings.span / selectedGaps;
  const otherGapSize = otherGaps > 0 ? (360 - settings.span) / otherGaps : selectedGapSize;
  const gapSizes = HOURS.map((_, index) =>
    selectedGapIndexes.includes(index) ? selectedGapSize : otherGapSize,
  );

  const nextAngles = [0];
  for (let index = 1; index < HOURS.length; index += 1) {
    nextAngles[index] = nextAngles[index - 1] + gapSizes[index - 1];
  }
  return nextAngles;
}

function renderTicks() {
  clock.querySelectorAll(".tick").forEach((tick) => tick.remove());
  const selectedGapIndexes = getSelectedGapIndexes();

  tickElements = HOURS.map((hour, index) => {
    const tick = document.createElement("div");
    tick.className = `tick${isSelectedHour(index, selectedGapIndexes) ? " selected" : ""}`;
    tick.textContent = hour;
    setTickPosition(tick, angles[index]);
    clock.appendChild(tick);
    return tick;
  });
}

function setTickPosition(tick, angle) {
  const radians = (angle * Math.PI) / 180;
  const radius = 42;
  const x = 50 + Math.sin(radians) * radius;
  const y = 50 - Math.cos(radians) * radius;
  tick.style.setProperty("--x", `${x}%`);
  tick.style.setProperty("--y", `${y}%`);
}

function updateTicks() {
  const selectedGapIndexes = getSelectedGapIndexes();
  tickElements.forEach((tick, index) => {
    tick.classList.toggle("selected", isSelectedHour(index, selectedGapIndexes));
    setTickPosition(tick, angles[index]);
  });
}

function applyDialStyle() {
  const isValidStyle = DIAL_STYLES.some((style) => style.value === settings.dialStyle);
  if (!isValidStyle) {
    settings.dialStyle = defaultSettings.dialStyle;
  }

  DIAL_STYLES.forEach((style) => {
    clock.classList.toggle(`style-${style.value}`, settings.dialStyle === style.value);
  });
}

function polarPoint(angle, radius) {
  const radians = (angle * Math.PI) / 180;
  return {
    x: 50 + Math.sin(radians) * radius,
    y: 50 - Math.cos(radians) * radius,
  };
}

function createAnnularSectorPath(startAngle, spanAngle, outerRadius, innerRadius) {
  const endAngle = startAngle + spanAngle;
  const largeArc = spanAngle > 180 ? 1 : 0;
  const outerStart = polarPoint(startAngle, outerRadius);
  const outerEnd = polarPoint(endAngle, outerRadius);
  const innerEnd = polarPoint(endAngle, innerRadius);
  const innerStart = polarPoint(startAngle, innerRadius);

  return [
    `M ${outerStart.x.toFixed(3)} ${outerStart.y.toFixed(3)}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x.toFixed(3)} ${outerEnd.y.toFixed(3)}`,
    `L ${innerEnd.x.toFixed(3)} ${innerEnd.y.toFixed(3)}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x.toFixed(3)} ${innerStart.y.toFixed(3)}`,
    "Z",
  ].join(" ");
}

function createArcPath(startAngle, spanAngle, radius) {
  const endAngle = startAngle + spanAngle;
  const largeArc = spanAngle > 180 ? 1 : 0;
  const start = polarPoint(startAngle, radius);
  const end = polarPoint(endAngle, radius);
  return `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`;
}

function updateTimeZone() {
  if (!hasActiveSelection()) {
    clock.classList.remove("sleep-zone");
    timeZoneHalo.setAttribute("d", "");
    timeZoneFill.setAttribute("d", "");
    timeZoneEdge.setAttribute("d", "");
    return;
  }

  const startAngle = angles[hourIndex(settings.startHour)];
  const spanAngle = Number(settings.span);
  const isSleepZone = Number(settings.startHour) === 12 && Number(settings.endHour) === 8;
  const isLongNight = settings.dialStyle === "long-night" && isSleepZone;
  const outerRadius = isLongNight ? 49 : 48;
  const innerRadius = isLongNight ? 27 : 31;
  const edgeRadius = isLongNight ? 43.5 : 43;

  clock.classList.toggle("sleep-zone", isSleepZone);
  timeZoneHalo.setAttribute("d", createArcPath(startAngle, spanAngle, 38));
  timeZoneFill.setAttribute("d", createAnnularSectorPath(startAngle, spanAngle, outerRadius, innerRadius));
  timeZoneEdge.setAttribute("d", createArcPath(startAngle, spanAngle, edgeRadius));
}

function getHourHandAngle(date) {
  const rawHour = date.getHours() % 12;
  const currentHour = rawHour === 0 ? 12 : rawHour;
  const currentIndex = hourIndex(currentHour);
  const nextIndex = (currentIndex + 1) % HOURS.length;
  const currentAngle = angles[currentIndex];
  let nextAngle = angles[nextIndex];

  if (nextAngle <= currentAngle) {
    nextAngle += 360;
  }

  const progress = (date.getMinutes() * 60 + date.getSeconds()) / 3600;
  return (currentAngle + (nextAngle - currentAngle) * progress) % 360;
}

function updateClock() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");

  timeReadout.textContent = `${hours}:${minutes}:${seconds}`;
  clock.style.setProperty("--hour-angle", `${getHourHandAngle(now)}deg`);
  clock.style.setProperty("--second-angle", `${now.getSeconds() * 6}deg`);
}

function hashDate(dateKey) {
  return [...dateKey].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 2166136261);
}

function createRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function choice(random, items) {
  return items[Math.floor(random() * items.length)];
}

function renderDailyIllustration() {
  const today = new Date();
  const dateKey = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
  const random = createRandom(hashDate(dateKey));
  const palettes = [
    ["#f6f0e6", "#92b7d8", "#d8563f", "#f0c95a", "#2f6656", "#5a4b68"],
    ["#f5ead8", "#7fb7a6", "#d95c42", "#e9c75f", "#253f3b", "#8f6f5c"],
    ["#f7f2df", "#85a9d6", "#c94c42", "#e7b951", "#386b58", "#5c5175"],
  ];
  const palette = choice(random, palettes);
  const [paper, sky, tomato, butter, moss, plum] = palette;
  const sunX = 12 + random() * 68;
  const sunY = 8 + random() * 24;
  const tableY = 68 + random() * 12;
  const windowX = 58 + random() * 20;
  const windowY = 14 + random() * 18;
  const clockX = 18 + random() * 18;
  const clockY = 44 + random() * 18;
  const sliceRotation = -18 + random() * 36;
  const sceneTilt = -2 + random() * 4;

  dailyIllustration.innerHTML = `
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img">
      <rect width="100" height="100" fill="${paper}" />
      <g opacity="0.88" transform="rotate(${sceneTilt} 50 50)">
        <path d="M-8 ${tableY} C 18 ${tableY - 9}, 42 ${tableY + 7}, 108 ${tableY - 5} L108 108 L-8 108 Z" fill="${sky}" opacity="0.42" />
        <path d="M${windowX} ${windowY} h23 v29 h-23 z" fill="#fffaf0" opacity="0.78" />
        <path d="M${windowX + 1} ${windowY + 1} h21 v27 h-21 z" fill="${butter}" opacity="0.46" />
        <path d="M${windowX + 11.5} ${windowY} v29 M${windowX} ${windowY + 14.5} h23" stroke="${plum}" stroke-width="0.55" opacity="0.62" />
        <circle cx="${sunX}" cy="${sunY}" r="${8 + random() * 8}" fill="${butter}" opacity="0.72" />
        <path d="M${sunX - 11} ${sunY + 6} C ${sunX - 2} ${sunY + 15}, ${sunX + 14} ${sunY + 12}, ${sunX + 21} ${sunY + 3}" fill="none" stroke="${tomato}" stroke-width="1.2" opacity="0.62" />
        <g transform="translate(${clockX} ${clockY}) rotate(${sliceRotation})">
          <circle cx="0" cy="0" r="16" fill="#fffaf0" opacity="0.86" />
          <path d="M0 0 L0 -16 A16 16 0 0 1 13.8 8 Z" fill="${tomato}" opacity="0.8" />
          <path d="M0 0 L-14 4" stroke="${moss}" stroke-width="1.7" stroke-linecap="round" />
          <path d="M0 0 L8 -10" stroke="${plum}" stroke-width="1" stroke-linecap="round" />
          <circle cx="0" cy="0" r="1.8" fill="${moss}" />
        </g>
        <path d="M9 ${tableY + 4} C 22 ${tableY - 2}, 34 ${tableY + 11}, 48 ${tableY + 4} S 76 ${tableY - 1}, 92 ${tableY + 5}" fill="none" stroke="${moss}" stroke-width="2.8" opacity="0.58" />
        <g opacity="0.8">
          ${Array.from({ length: 7 }, (_, index) => {
            const x = 8 + random() * 86;
            const y = 18 + random() * 58;
            const w = 4 + random() * 12;
            const h = 1.5 + random() * 4;
            const color = choice(random, [tomato, butter, moss, plum, sky]);
            const rotate = -30 + random() * 60;
            return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="0.45" fill="${color}" opacity="0.46" transform="rotate(${rotate.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})" />`;
          }).join("")}
        </g>
      </g>
    </svg>
  `;
}

function refreshLayout({ persist = true } = {}) {
  clampSpan();
  angles = calculateAngles();
  applyDialStyle();
  updateTimeZone();
  updateTicks();
  updateClock();
  if (persist) {
    saveSettings();
  }
}

function populateControls() {
  DIAL_STYLES.forEach((style) => {
    dialStyleSelect.add(new Option(style.label, style.value));
  });

  startHourSelect.add(new Option("无", ""));
  endHourSelect.add(new Option("无", ""));

  HOURS.forEach((hour) => {
    const startOption = new Option(`${hour} 点`, hour);
    const endOption = new Option(`${hour} 点`, hour);
    startHourSelect.add(startOption);
    endHourSelect.add(endOption);
  });

  dialStyleSelect.value = settings.dialStyle;
  startHourSelect.value = String(settings.startHour);
  endHourSelect.value = String(settings.endHour);
  minGapRange.value = String(settings.minGap);
}

dialStyleSelect.addEventListener("change", () => {
  settings.dialStyle = dialStyleSelect.value;
  refreshLayout();
});

startHourSelect.addEventListener("change", () => {
  settings.startHour = startHourSelect.value === "" ? "" : Number(startHourSelect.value);
  if (hasActiveSelection() && settings.startHour === settings.endHour) {
    const nextIndex = (hourIndex(settings.startHour) + 1) % HOURS.length;
    settings.endHour = HOURS[nextIndex];
    endHourSelect.value = String(settings.endHour);
  }
  refreshLayout();
});

endHourSelect.addEventListener("change", () => {
  settings.endHour = endHourSelect.value === "" ? "" : Number(endHourSelect.value);
  if (hasActiveSelection() && settings.startHour === settings.endHour) {
    const previousIndex = (hourIndex(settings.endHour) + HOURS.length - 1) % HOURS.length;
    settings.startHour = HOURS[previousIndex];
    startHourSelect.value = String(settings.startHour);
  }
  refreshLayout();
});

spanRange.addEventListener("input", () => {
  settings.span = Number(spanRange.value);
  refreshLayout();
});

minGapRange.addEventListener("input", () => {
  settings.minGap = Number(minGapRange.value);
  refreshLayout();
});

resetButton.addEventListener("click", () => {
  const currentDialStyle = settings.dialStyle;
  settings = { ...defaultSettings, dialStyle: currentDialStyle };
  dialStyleSelect.value = String(settings.dialStyle);
  startHourSelect.value = String(settings.startHour);
  endHourSelect.value = String(settings.endHour);
  refreshLayout();
});

renderDailyIllustration();
populateControls();
clampSpan();
angles = calculateAngles();
applyDialStyle();
renderTicks();
updateTimeZone();
updateClock();
setInterval(updateClock, 250);
