const state = {
  frames: [],
  selectedFrameId: null,
  assignments: [],
  cropVideoUrl: "",
  cropSelection: null,
  cropImages: [],
  cropPage: 0,
  pdfImages: [],
  pdfPage: 0,
  isSelectingCrop: false,
  cropDragStart: null,
  savedCards: [],
  pendingTaskFlow: null,
  editingTaskFlowId: null,
  editingTaskFlowCard: null,
  activeTaskCardId: null,
  zoomImages: [],
  zoomImageIndex: 0,
  memoSaveTimers: {},
};

const els = {
  tabButtons: document.querySelectorAll(".tab-button"),
  builderTab: document.querySelector("#builderTab"),
  cardsTab: document.querySelector("#cardsTab"),
  completedTab: document.querySelector("#completedTab"),
  executeTab: document.querySelector("#executeTab"),
  cropperTab: document.querySelector("#cropperTab"),
  pdfTab: document.querySelector("#pdfTab"),
  promptsTab: document.querySelector("#promptsTab"),
  usageTab: document.querySelector("#usageTab"),
  documentUsageTab: document.querySelector("#documentUsageTab"),
  videoInput: document.querySelector("#videoInput"),
  extractFrames: document.querySelector("#extractFrames"),
  intervalInput: document.querySelector("#intervalInput"),
  frameGrid: document.querySelector("#frameGrid"),
  frameStatus: document.querySelector("#frameStatus"),
  stepAssignments: document.querySelector("#stepAssignments"),
  videoProbe: document.querySelector("#videoProbe"),
  scratchCanvas: document.querySelector("#scratchCanvas"),
  recipeCanvas: document.querySelector("#recipeCanvas"),
  previewCanvasWrap: document.querySelector("#previewCanvasWrap"),
  dropOverlay: document.querySelector("#dropOverlay"),
  descriptionInput: document.querySelector("#descriptionInput"),
  resetBuilder: document.querySelector("#resetBuilder"),
  refreshPreview: document.querySelector("#refreshPreview"),
  downloadPng: document.querySelector("#downloadPng"),
  downloadJpg: document.querySelector("#downloadJpg"),
  taskTitleInput: document.querySelector("#taskTitleInput"),
  referenceUrlInput: document.querySelector("#referenceUrlInput"),
  cardImageInput: document.querySelector("#cardImageInput"),
  workflowTextInput: document.querySelector("#workflowTextInput"),
  saveCardImage: document.querySelector("#saveCardImage"),
  saveSummaryCard: document.querySelector("#saveSummaryCard"),
  cancelSummaryEdit: document.querySelector("#cancelSummaryEdit"),
  summaryPreview: document.querySelector("#summaryPreview"),
  cardGallery: document.querySelector("#cardGallery"),
  cardGalleryStatus: document.querySelector("#cardGalleryStatus"),
  completedGalleryStatus: document.querySelector("#completedGalleryStatus"),
  executionTitle: document.querySelector("#executionTitle"),
  executionStatus: document.querySelector("#executionStatus"),
  executionContent: document.querySelector("#executionContent"),
  executionSaveMessage: document.querySelector("#executionSaveMessage"),
  saveExecutionProgress: document.querySelector("#saveExecutionProgress"),
  cropVideoInput: document.querySelector("#cropVideoInput"),
  cropIntervalInput: document.querySelector("#cropIntervalInput"),
  generateCrops: document.querySelector("#generateCrops"),
  resetCropper: document.querySelector("#resetCropper"),
  captureCurrentScreen: document.querySelector("#captureCurrentScreen"),
  cropStatus: document.querySelector("#cropStatus"),
  cropPreviewWrap: document.querySelector("#cropPreviewWrap"),
  cropPreviewCanvas: document.querySelector("#cropPreviewCanvas"),
  cropSelection: document.querySelector("#cropSelection"),
  cropVideoProbe: document.querySelector("#cropVideoProbe"),
  cropWorkCanvas: document.querySelector("#cropWorkCanvas"),
  cropPageStatus: document.querySelector("#cropPageStatus"),
  cropPager: document.querySelector("#cropPager"),
  cropPages: document.querySelector("#cropPages"),
  pdfInput: document.querySelector("#pdfInput"),
  pdfPagesPerImage: document.querySelector("#pdfPagesPerImage"),
  generatePdfPages: document.querySelector("#generatePdfPages"),
  resetPdfPages: document.querySelector("#resetPdfPages"),
  pdfPageStatus: document.querySelector("#pdfPageStatus"),
  pdfPager: document.querySelector("#pdfPager"),
  pdfPages: document.querySelector("#pdfPages"),
  promptTitleInput: document.querySelector("#promptTitleInput"),
  promptStepsInput: document.querySelector("#promptStepsInput"),
  promptBenefitsInput: document.querySelector("#promptBenefitsInput"),
  benefitOptions: document.querySelector("#benefitOptions"),
  selectedBenefits: document.querySelector("#selectedBenefits"),
  editBenefits: document.querySelector("#editBenefits"),
  resetPrompts: document.querySelector("#resetPrompts"),
  generatePrompts: document.querySelector("#generatePrompts"),
  generateImagePrompt: document.querySelector("#generateImagePrompt"),
  imagePromptTaskTitle: document.querySelector("#imagePromptTaskTitle"),
  completedProcedureInput: document.querySelector("#completedProcedureInput"),
  gptPromptOutput: document.querySelector("#gptPromptOutput"),
  tsussyPromptOutput: document.querySelector("#tsussyPromptOutput"),
  promptOutputPanel: document.querySelector("#promptsTab"),
  imageZoomModal: document.querySelector("#imageZoomModal"),
  imageZoomPreview: document.querySelector("#imageZoomPreview"),
  closeImageZoom: document.querySelector("#closeImageZoom"),
  prevImageZoom: document.querySelector("#prevImageZoom"),
  nextImageZoom: document.querySelector("#nextImageZoom"),
  imageZoomCounter: document.querySelector("#imageZoomCounter"),
};

const ctx = els.recipeCanvas.getContext("2d");
const MAX_VISIBLE_STEPS = 10;
const CARD_DB_NAME = "recipe-card-maker";
const CARD_STORE_NAME = "completed-cards";
const HIDDEN_BUNDLED_CARD_KEY = "hidden-bundled-recipe-cards";

function getStepLayout() {
  const gridTop = 500;
  const cardW = 542;
  const cardH = 360;
  const gap = 18;
  const positions = Array.from({ length: MAX_VISIBLE_STEPS }, (_, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    return [36 + col * (cardW + gap), gridTop + row * (cardH + gap)];
  });

  return {
    gridTop,
    cardW,
    cardH,
    gap,
    positions,
    bottom: gridTop + Math.ceil(MAX_VISIBLE_STEPS / 2) * cardH + (Math.ceil(MAX_VISIBLE_STEPS / 2) - 1) * gap,
  };
}

function lines(value) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function getRecipe() {
  return parseDescription(els.descriptionInput.value);
}

function parseDescription(value) {
  const rawLines = lines(value).filter((line) => line !== "概要欄");
  const ingredients = [];
  const steps = [];
  const nutrition = [];
  let expiry = "";
  let section = "intro";
  const intro = [];
  const nutritionLabels = /^(エネルギー|たんぱく質|タンパク質|蛋白質|脂質|糖質|炭水化物|食物繊維|塩分|食塩相当量|カロリー)/;

  rawLines.forEach((line) => {
    if (/^【?材料】?$/.test(line)) {
      section = "ingredients";
      return;
    }
    if (/^【?(作り方|手順|レシピ工程)】?$/.test(line)) {
      section = "steps";
      return;
    }
    if (/^賞味期限|^日持ち|^保存/.test(line)) {
      expiry = line.replace(/^(賞味期限|日持ち|保存)\s*/, "").trim() || line;
      section = "after";
      return;
    }
    if (nutritionLabels.test(line)) {
      nutrition.push(line);
      section = "nutrition";
      return;
    }

    if (section === "ingredients") {
      ingredients.push(normalizeDots(line));
      return;
    }
    if (section === "steps") {
      steps.push(line.replace(/^[0-9０-９]+[.)．、\s]*/, "").trim());
      return;
    }
    if (section === "nutrition") {
      nutrition.push(line);
      return;
    }
    if (section === "intro") {
      intro.push(line);
    }
  });

  const firstIngredient = ingredients[0]?.split(/\s+/)[0] ?? "料理";
  const title = intro.find((line) => !/^概要欄$/.test(line)) || `${firstIngredient}レシピ`;

  return {
    title,
    subtitle: "材料と手順がひと目でわかるレシピ",
    ingredients,
    steps,
    nutrition,
    expiry: expiry || "冷蔵2日",
  };
}

function normalizeDots(line) {
  return line.replace(/[・･]{2,}|[.．。]{2,}|…+/g, " ");
}

function waitForVideoEvent(video, eventName) {
  return new Promise((resolve, reject) => {
    const onEvent = () => cleanup(resolve);
    const onError = () => cleanup(() => reject(new Error("動画を読み込めませんでした")));
    const cleanup = (done) => {
      video.removeEventListener(eventName, onEvent);
      video.removeEventListener("error", onError);
      done();
    };
    video.addEventListener(eventName, onEvent, { once: true });
    video.addEventListener("error", onError, { once: true });
  });
}

async function seekVideo(video, time) {
  video.currentTime = Math.min(Math.max(time, 0), Math.max(video.duration - 0.1, 0));
  await waitForVideoEvent(video, "seeked");
}

async function extractFrames() {
  const file = els.videoInput.files?.[0];
  if (!file) {
    els.frameStatus.textContent = "先に動画を選択してください";
    return;
  }

  state.frames = [];
  state.selectedFrameId = null;
  renderFrames();
  renderAssignments();

  const videoUrl = URL.createObjectURL(file);
  const video = els.videoProbe;
  video.src = videoUrl;
  video.load();
  els.frameStatus.textContent = "動画を読み込み中...";

  try {
    await waitForVideoEvent(video, "loadedmetadata");
    const interval = Math.max(1, Number(els.intervalInput.value) || 4);
    const duration = Math.min(video.duration || 0, 180);
    const times = [];

    for (let t = 0; t < duration; t += interval) {
      times.push(t);
    }
    if (duration > 1 && times[times.length - 1] !== duration - 0.5) {
      times.push(Math.max(duration - 0.5, 0));
    }

    const scratch = els.scratchCanvas;
    const scratchCtx = scratch.getContext("2d");
    const maxWidth = 960;
    const ratio = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    scratch.width = Math.round(video.videoWidth * ratio);
    scratch.height = Math.round(video.videoHeight * ratio);

    for (let i = 0; i < times.length; i += 1) {
      els.frameStatus.textContent = `${i + 1} / ${times.length} 枚を抽出中...`;
      await seekVideo(video, times[i]);
      scratchCtx.drawImage(video, 0, 0, scratch.width, scratch.height);
      state.frames.push({
        id: crypto.randomUUID(),
        time: times[i],
        dataUrl: scratch.toDataURL("image/jpeg", 0.86),
      });
      renderFrames();
    }

    state.selectedFrameId = state.frames[0]?.id ?? null;
    autoAssignFrames();
    els.frameStatus.textContent = `${state.frames.length} 枚の候補画像`;
  } catch (error) {
    els.frameStatus.textContent = error.message;
  } finally {
    URL.revokeObjectURL(videoUrl);
  }
}

function autoAssignFrames() {
  const steps = getRecipe().steps;
  const lastIndex = Math.max(state.frames.length - 1, 0);
  state.assignments = steps.map((_, index) => {
    const frameIndex =
      steps.length <= 1 ? 0 : Math.round((index / Math.max(steps.length - 1, 1)) * lastIndex);
    return state.frames[frameIndex]?.id ?? "";
  });
  renderFrames();
  renderAssignments();
  drawRecipe();
}

function renderFrames() {
  els.frameGrid.innerHTML = "";
  if (!state.frames.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "抽出した候補画像がここに並びます。";
    els.frameGrid.append(empty);
    return;
  }

  state.frames.forEach((frame, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `frame-card${state.selectedFrameId === frame.id ? " selected" : ""}`;
    card.draggable = true;
    card.innerHTML = `<img alt="候補画像 ${index + 1}" src="${frame.dataUrl}"><span>${formatTime(frame.time)}</span>`;
    card.addEventListener("click", () => {
      state.selectedFrameId = frame.id;
      renderFrames();
    });
    card.addEventListener("dragstart", (event) => {
      state.selectedFrameId = frame.id;
      card.classList.add("dragging");
      els.previewCanvasWrap.classList.add("drag-active");
      event.dataTransfer.effectAllowed = "copy";
      event.dataTransfer.setData("text/plain", frame.id);
      renderDropZones();
    });
    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      els.previewCanvasWrap.classList.remove("drag-active");
      clearDropZoneHover();
    });
    els.frameGrid.append(card);
  });
}

function renderAssignments() {
  const steps = getRecipe().steps;
  if (state.assignments.length !== steps.length) {
    state.assignments = steps.map((_, index) => state.assignments[index] ?? "");
  }

  els.stepAssignments.innerHTML = "";
  if (!steps.length) {
    const empty = document.createElement("p");
    empty.textContent = "工程テキストを入力すると割り当て欄が出ます。";
    els.stepAssignments.append(empty);
    return;
  }

  steps.forEach((step, index) => {
    const frame = findFrame(state.assignments[index]);
    const row = document.createElement("div");
    row.className = "assignment";

    const image = document.createElement("img");
    image.alt = `工程 ${index + 1}`;
    image.src = frame?.dataUrl ?? placeholderDataUrl(index + 1);

    const body = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = `${index + 1}. ${step}`;

    const select = document.createElement("select");
    select.innerHTML = `<option value="">画像なし</option>${state.frames
      .map(
        (item, frameIndex) =>
          `<option value="${item.id}" ${item.id === state.assignments[index] ? "selected" : ""}>候補 ${frameIndex + 1}（${formatTime(item.time)}）</option>`,
      )
      .join("")}`;
    select.addEventListener("change", () => {
      state.assignments[index] = select.value;
      renderAssignments();
      drawRecipe();
    });

    const useSelected = document.createElement("button");
    useSelected.type = "button";
    useSelected.textContent = "選択中の候補を使う";
    useSelected.addEventListener("click", () => {
      state.assignments[index] = state.selectedFrameId ?? "";
      renderAssignments();
      drawRecipe();
    });

    body.append(title, select, useSelected);
    row.append(image, body);
    els.stepAssignments.append(row);
  });
}

function findFrame(id) {
  return state.frames.find((frame) => frame.id === id);
}

function formatTime(seconds) {
  const total = Math.round(seconds);
  const min = Math.floor(total / 60);
  const sec = String(total % 60).padStart(2, "0");
  return `${min}:${sec}`;
}

function placeholderDataUrl(number) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  const localCtx = canvas.getContext("2d");
  localCtx.fillStyle = "#eadfce";
  localCtx.fillRect(0, 0, canvas.width, canvas.height);
  localCtx.fillStyle = "#3f8d37";
  localCtx.beginPath();
  localCtx.arc(160, 90, 38, 0, Math.PI * 2);
  localCtx.fill();
  localCtx.fillStyle = "#fff";
  localCtx.font = "700 42px system-ui";
  localCtx.textAlign = "center";
  localCtx.textBaseline = "middle";
  localCtx.fillText(number, 160, 92);
  return canvas.toDataURL("image/png");
}

function drawRecipe() {
  const canvas = els.recipeCanvas;
  const width = canvas.width;
  const height = canvas.height;
  const recipe = getRecipe();
  const steps = recipe.steps.slice(0, MAX_VISIBLE_STEPS);
  const ingredients = recipe.ingredients;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#fffdf7";
  roundRect(ctx, 0, 0, width, height, 28, true, false);
  drawDecor();

  ctx.fillStyle = "#2b2118";
  ctx.textAlign = "center";
  drawFitText(recipe.title, width / 2, 88, 64, 900, "900");

  ctx.fillStyle = "#e86d1f";
  drawFitText(recipe.subtitle, width / 2, 156, 32, 760, "800");
  drawRibbon(270, 186, 660, 52, recipe.subtitle);

  drawInfoBox(36, 270, 680, 210, "材料", ingredients);
  drawSmallInfo(748, 270, 416, 210);

  const { cardW, cardH, positions, bottom } = getStepLayout();

  steps.slice(0, MAX_VISIBLE_STEPS).forEach((step, index) => {
    const [x, y] = positions[index];
    drawStepCard(x, y, cardW, cardH, index + 1, step, state.assignments[index]);
  });

  const summaryY = bottom + 38;
  drawFinishCard(36, summaryY, 496, 330, state.assignments[10] || state.assignments[steps.length - 1]);
  drawTextPanel(568, summaryY, 290, 330, "栄養", recipe.nutrition.join("\n"));
  drawTextPanel(892, summaryY, 272, 330, "日持ち", recipe.expiry);
  drawFooter(recipe);
  renderDropZones();
}

function getPreviewDropZones() {
  const recipe = getRecipe();
  const steps = recipe.steps.slice(0, MAX_VISIBLE_STEPS);
  const { cardW, cardH, positions, bottom } = getStepLayout();

  const zones = steps.map((step, index) => ({
    assignmentIndex: index,
    label: `工程 ${index + 1}`,
    x: positions[index][0],
    y: positions[index][1],
    w: cardW,
    h: cardH,
  }));

  if (recipe.steps.length) {
    zones.push({
      assignmentIndex:
        recipe.steps.length > MAX_VISIBLE_STEPS ? MAX_VISIBLE_STEPS : Math.max(recipe.steps.length - 1, 0),
      label: "できあがり",
      x: 36,
      y: bottom + 38,
      w: 496,
      h: 330,
    });
  }

  return zones;
}

function renderDropZones() {
  const canvasRect = els.recipeCanvas.getBoundingClientRect();
  const scaleX = canvasRect.width / els.recipeCanvas.width;
  const scaleY = canvasRect.height / els.recipeCanvas.height;
  els.dropOverlay.innerHTML = "";

  getPreviewDropZones().forEach((zone) => {
    const dropZone = document.createElement("div");
    dropZone.className = "drop-zone";
    dropZone.title = `${zone.label}に割り当て`;
    dropZone.style.left = `${zone.x * scaleX}px`;
    dropZone.style.top = `${zone.y * scaleY}px`;
    dropZone.style.width = `${zone.w * scaleX}px`;
    dropZone.style.height = `${zone.h * scaleY}px`;
    dropZone.dataset.assignmentIndex = String(zone.assignmentIndex);

    dropZone.addEventListener("dragover", (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      clearDropZoneHover();
      dropZone.classList.add("over");
    });
    dropZone.addEventListener("dragleave", () => {
      dropZone.classList.remove("over");
    });
    dropZone.addEventListener("drop", (event) => {
      event.preventDefault();
      const frameId = event.dataTransfer.getData("text/plain");
      assignFrameToPreviewZone(frameId, Number(dropZone.dataset.assignmentIndex));
      els.previewCanvasWrap.classList.remove("drag-active");
      clearDropZoneHover();
    });

    els.dropOverlay.append(dropZone);
  });
}

function clearDropZoneHover() {
  els.dropOverlay.querySelectorAll(".drop-zone.over").forEach((zone) => {
    zone.classList.remove("over");
  });
}

function assignFrameToPreviewZone(frameId, assignmentIndex) {
  if (!findFrame(frameId) || Number.isNaN(assignmentIndex)) return;
  const recipe = getRecipe();
  if (state.assignments.length !== recipe.steps.length) {
    state.assignments = recipe.steps.map((_, index) => state.assignments[index] ?? "");
  }
  state.assignments[assignmentIndex] = frameId;
  state.selectedFrameId = frameId;
  renderFrames();
  renderAssignments();
  drawRecipe();
}

function drawDecor() {
  ctx.strokeStyle = "#d8922c";
  ctx.lineWidth = 3;
  roundRect(ctx, 8, 8, 1184, 2904, 24, false, true);

  ctx.fillStyle = "#3f8d37";
  ctx.font = "700 26px system-ui";
  ctx.textAlign = "left";
  ctx.fillText("RECIPE", 58, 74);

  ctx.strokeStyle = "#74a95d";
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(994 + i * 28, 78 + i * 7, 16, 0.2, 5.6);
    ctx.stroke();
  }
}

function drawRibbon(x, y, w, h, text) {
  ctx.fillStyle = "#f5c84b";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - 28, y + h / 2);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + 28, y + h / 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#2b2118";
  ctx.textAlign = "center";
  ctx.font = "800 28px system-ui";
  ctx.fillText(text, x + w / 2, y + 36);
}

function drawInfoBox(x, y, w, h, title, items) {
  ctx.strokeStyle = "#3f8d37";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18, false, true);
  drawPill(x + 22, y - 18, 136, 40, title);

  ctx.fillStyle = "#2b2118";
  ctx.textAlign = "left";
  const fontSize = items.length > 6 ? 22 : 26;
  const lineHeight = items.length > 6 ? 23 : 32;
  ctx.font = `700 ${fontSize}px system-ui`;
  items.slice(0, 8).forEach((item, index) => {
    ctx.fillText(`・ ${item}`, x + 38, y + 48 + index * lineHeight);
  });
}

function drawSmallInfo(x, y, w, h) {
  ctx.strokeStyle = "#3f8d37";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18, false, true);
  drawPill(x + 22, y - 18, 220, 40, "レシピ情報");
  ctx.fillStyle = "#2b2118";
  ctx.textAlign = "left";
  ctx.font = "700 30px system-ui";
  ctx.fillText("概要欄から自動整形", x + 36, y + 70);
  ctx.fillText("工程画像を選択", x + 36, y + 118);
  ctx.strokeStyle = "#dba13c";
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(x + 34, y + 146);
  ctx.lineTo(x + w - 34, y + 146);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = "700 24px system-ui";
  ctx.fillText("動画から工程画像を抽出", x + 36, y + 184);
}

function drawStepCard(x, y, w, h, number, title, frameId) {
  ctx.strokeStyle = "#e29a37";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18, false, true);
  drawNumber(number, x + 52, y + 52);
  ctx.fillStyle = "#2b2118";
  ctx.textAlign = "left";
  drawFitText(title, x + 100, y + 58, 28, w - 124, "900", "left");

  const imageX = x + 24;
  const imageY = y + 104;
  const imageW = w - 48;
  const imageH = h - 132;
  drawFrameImage(findFrame(frameId), imageX, imageY, imageW, imageH, number);
}

function drawFinishCard(x, y, w, h, frameId) {
  ctx.strokeStyle = "#e29a37";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18, false, true);
  ctx.fillStyle = "#e86d1f";
  roundRect(ctx, x + 32, y + 18, w - 64, 46, 18, true, false);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = "900 28px system-ui";
  ctx.fillText("できあがりイメージ", x + w / 2, y + 50);
  drawFrameImage(findFrame(frameId), x + 24, y + 84, w - 48, h - 108, 5);
}

function drawTextPanel(x, y, w, h, title, text) {
  ctx.strokeStyle = "#3f8d37";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18, false, true);
  drawPill(x + 42, y - 18, w - 84, 40, title);
  ctx.fillStyle = "#2b2118";
  ctx.textAlign = "left";
  wrapText(text, x + 34, y + 70, w - 68, 34, 26, "700");
}

function drawFooter(recipe) {
  ctx.fillStyle = "#dfeecb";
  roundRect(ctx, 24, 2838, 1152, 54, 18, true, false);
  ctx.fillStyle = "#2b2118";
  ctx.textAlign = "left";
  ctx.font = "700 24px system-ui";
  const footerText = `${recipe.ingredients.length}材料 / ${recipe.steps.length}工程 / ${recipe.expiry}`;
  ctx.fillText(footerText.slice(0, 54), 70, 2874);
  ctx.fillStyle = "#e86d1f";
  ctx.fillText("♥", 1124, 2874);
}

function drawPill(x, y, w, h, text) {
  const gradient = ctx.createLinearGradient(x, y, x + w, y);
  gradient.addColorStop(0, "#56a948");
  gradient.addColorStop(1, "#2f7f2f");
  ctx.fillStyle = gradient;
  roundRect(ctx, x, y, w, h, 18, true, false);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = "900 24px system-ui";
  ctx.fillText(text, x + w / 2, y + 28);
}

function drawNumber(number, x, y) {
  ctx.fillStyle = "#3f8d37";
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 44px system-ui";
  ctx.fillText(number, x, y + 2);
  ctx.textBaseline = "alphabetic";
}

function drawFrameImage(frame, x, y, w, h, number) {
  const img = new Image();
  img.onload = () => {
    ctx.save();
    roundRect(ctx, x, y, w, h, 12, false, false);
    ctx.clip();
    containImage(ctx, img, x, y, w, h);
    ctx.restore();
  };
  img.src = frame?.dataUrl ?? placeholderDataUrl(number);
}

function containImage(localCtx, img, x, y, w, h) {
  localCtx.fillStyle = "#f1eadf";
  localCtx.fillRect(x, y, w, h);

  const scale = Math.min(w / img.width, h / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const drawX = x + (w - drawW) / 2;
  const drawY = y + (h - drawH) / 2;
  localCtx.drawImage(img, drawX, drawY, drawW, drawH);
}

function drawFitText(text, x, y, maxSize, maxWidth, weight = "700", align = "center") {
  let size = maxSize;
  ctx.textAlign = align;
  do {
    ctx.font = `${weight} ${size}px system-ui`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  } while (size > 18);
  ctx.fillText(text, x, y);
}

function wrapText(text, x, y, maxWidth, lineHeight, size, weight = "700") {
  ctx.font = `${weight} ${size}px system-ui`;
  const sourceLines = text.split("\n");
  let lineY = y;

  sourceLines.forEach((sourceLine) => {
    let line = "";
    for (const char of sourceLine) {
      const testLine = line + char;
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, x, lineY);
        line = char;
        lineY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) {
      ctx.fillText(line, x, lineY);
      lineY += lineHeight;
    }
  });
}

function roundRect(localCtx, x, y, w, h, r, fill, stroke) {
  const radius = Math.min(r, w / 2, h / 2);
  localCtx.beginPath();
  localCtx.moveTo(x + radius, y);
  localCtx.arcTo(x + w, y, x + w, y + h, radius);
  localCtx.arcTo(x + w, y + h, x, y + h, radius);
  localCtx.arcTo(x, y + h, x, y, radius);
  localCtx.arcTo(x, y, x + w, y, radius);
  localCtx.closePath();
  if (fill) localCtx.fill();
  if (stroke) localCtx.stroke();
}

function downloadImage(type) {
  drawRecipe();
  setTimeout(() => {
    const link = document.createElement("a");
    const ext = type === "image/jpeg" ? "jpg" : "png";
    link.download = `recipe-sheet.${ext}`;
    link.href = els.recipeCanvas.toDataURL(type, 0.92);
    link.click();
  }, 150);
}

function resetBuilderInputs() {
  if (!confirm("レシピ作成画面の入力内容と候補画像をリセットしますか？")) return;

  state.frames = [];
  state.selectedFrameId = null;
  state.assignments = [];
  els.videoInput.value = "";
  els.intervalInput.value = "4";
  els.descriptionInput.value = "";
  els.videoProbe.removeAttribute("src");
  els.videoProbe.load();
  els.frameStatus.textContent = "動画を選択してください";
  els.dropOverlay.innerHTML = "";
  els.previewCanvasWrap.classList.remove("drag-active");
  renderFrames();
  renderAssignments();
  drawRecipe();
}

function switchTab(tabName) {
  const isSummarize = tabName === "summarize";
  const isCompleted = tabName === "completed";
  const isExecute = tabName === "execute";
  const isCropper = tabName === "cropper";
  const isPdf = tabName === "pdf";
  const isPrompts = tabName === "prompts";
  const isUsage = tabName === "usage";
  const isDocumentUsage = tabName === "documentUsage";
  els.builderTab.hidden =
    isSummarize || isCompleted || isExecute || isCropper || isPdf || isPrompts || isUsage || isDocumentUsage;
  els.cardsTab.hidden = !isSummarize;
  els.completedTab.hidden = !isCompleted;
  els.executeTab.hidden = !isExecute;
  els.cropperTab.hidden = !isCropper;
  els.pdfTab.hidden = !isPdf;
  els.promptsTab.hidden = !isPrompts;
  els.usageTab.hidden = !isUsage;
  els.documentUsageTab.hidden = !isDocumentUsage;
  els.tabButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tabName);
  });
  if (isCompleted || isExecute) {
    loadSavedCards();
  } else if (isCropper) {
    drawCropPreview();
  } else {
    renderDropZones();
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("画像を読み込めませんでした"));
    reader.readAsDataURL(file);
  });
}

function openCardDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(CARD_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CARD_STORE_NAME)) {
        db.createObjectStore(CARD_STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("完成カード保存用DBを開けませんでした"));
  });
}

async function withCardStore(mode, callback) {
  const db = await openCardDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(CARD_STORE_NAME, mode);
    const store = transaction.objectStore(CARD_STORE_NAME);
    const request = callback(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("完成カードの保存処理に失敗しました"));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => {
      db.close();
      reject(new Error("完成カードの保存処理に失敗しました"));
    };
  });
}

function addCardRecord(card) {
  return withCardStore("readwrite", (store) => store.add(card));
}

function putCardRecord(card) {
  return withCardStore("readwrite", (store) => store.put(card));
}

function getCardRecords() {
  return withCardStore("readonly", (store) => store.getAll());
}

function deleteCardRecord(cardId) {
  return withCardStore("readwrite", (store) => store.delete(cardId));
}

function getHiddenBundledCardIds() {
  try {
    return JSON.parse(localStorage.getItem(HIDDEN_BUNDLED_CARD_KEY) || "[]");
  } catch {
    return [];
  }
}

function hideBundledCard(cardId) {
  const hiddenIds = new Set(getHiddenBundledCardIds());
  hiddenIds.add(cardId);
  localStorage.setItem(HIDDEN_BUNDLED_CARD_KEY, JSON.stringify([...hiddenIds]));
}

async function getBundledCards() {
  try {
    const response = await fetch("/seed-cards.json", { cache: "no-store" });
    if (!response.ok) return [];
    const hiddenIds = new Set(getHiddenBundledCardIds());
    const cards = await response.json();
    return cards.filter((card) => !hiddenIds.has(card.id));
  } catch {
    return [];
  }
}

async function summarizeTaskFlow() {
  const files = Array.from(els.cardImageInput.files || []);
  const editingCard = state.editingTaskFlowCard;
  if (!files.length && !editingCard) {
    els.cardGalleryStatus.textContent = "先にAI生成画像を選択してください";
    return;
  }

  const workflowText = els.workflowTextInput.value.trim();
  if (!workflowText) {
    els.cardGalleryStatus.textContent = "作業手順書(Claudeで生成)を貼り付けてください";
    return;
  }

  const taskTitle = els.taskTitleInput.value.trim();
  if (!taskTitle) {
    els.cardGalleryStatus.textContent = "作業タスク名を入力してください";
    return;
  }

  const originalLabel = els.saveCardImage.textContent;
  els.saveCardImage.disabled = true;
  els.saveCardImage.textContent = "まとめ中...";

  try {
    const images = files.length
      ? await Promise.all(files.map((selectedFile) => readFileAsDataUrl(selectedFile)))
      : getCardImages(editingCard);
    const referenceUrl = els.referenceUrlInput.value.trim();
    const summary = parseWorkflowSummary(workflowText, taskTitle);
    state.pendingTaskFlow = {
      kind: "task-flow",
      title: taskTitle,
      referenceUrl,
      image: images[0],
      images,
      workflowText,
      summary,
      checkedItems: editingCard?.checkedItems || {},
      checkedSteps: editingCard?.checkedSteps || {},
      userMemo: editingCard?.userMemo || "",
    };
    els.summaryPreview.innerHTML = renderTaskFlowDetailMarkup(state.pendingTaskFlow, {
      isChecklist: true,
      isInteractive: false,
      canReorderImages: true,
    });
    els.summaryPreview.classList.remove("summary-preview-empty");
    els.saveSummaryCard.disabled = false;
    els.cardGalleryStatus.textContent = state.editingTaskFlowId
      ? "修正内容を確認しました。下の保存ボタンで上書きできます。"
      : "まとめ完了。下の保存ボタンで完成品カードに保存できます。";
  } catch (error) {
    els.cardGalleryStatus.textContent = error.message;
  } finally {
    els.saveCardImage.disabled = false;
    els.saveCardImage.textContent = originalLabel;
  }
}

async function saveSummarizedTaskFlow() {
  if (!state.pendingTaskFlow) {
    els.cardGalleryStatus.textContent = "先に「まとめる」を押してください";
    return;
  }

  const originalLabel = els.saveSummaryCard.textContent;
  els.saveSummaryCard.disabled = true;
  els.saveSummaryCard.textContent = "保存中...";

  try {
    if (state.editingTaskFlowId) {
      await updateCompletedCard(
        state.editingTaskFlowId,
        {
          ...state.pendingTaskFlow,
          updatedAt: new Date().toISOString(),
        },
        true,
      );
    } else {
      await addCardRecord({
        id: crypto.randomUUID(),
        ...state.pendingTaskFlow,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    const wasEditing = Boolean(state.editingTaskFlowId);
    resetTaskFlowForm();
    els.cardGalleryStatus.textContent = wasEditing ? "完成品カードを修正しました" : "完成品カードに保存しました";
    await loadSavedCards();
    switchTab("completed");
  } catch (error) {
    els.cardGalleryStatus.textContent = error.message;
  } finally {
    els.saveSummaryCard.textContent = state.editingTaskFlowId ? originalLabel : "完成品に保存";
    els.saveSummaryCard.disabled = !state.pendingTaskFlow;
  }
}

function resetTaskFlowForm() {
  els.taskTitleInput.value = "";
  els.referenceUrlInput.value = "";
  els.cardImageInput.value = "";
  els.workflowTextInput.value = "";
  els.summaryPreview.innerHTML = "作業タスク名、画像、作業フローを入れて「まとめる」を押してください。";
  els.summaryPreview.classList.add("summary-preview-empty");
  els.saveCardImage.textContent = "まとめる";
  els.saveSummaryCard.textContent = "完成品に保存";
  els.saveSummaryCard.disabled = true;
  els.cancelSummaryEdit.hidden = true;
  state.pendingTaskFlow = null;
  state.editingTaskFlowId = null;
  state.editingTaskFlowCard = null;
}

function reorderPendingTaskImages(index, direction) {
  if (!state.pendingTaskFlow?.images?.length) return;
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= state.pendingTaskFlow.images.length) return;

  const images = [...state.pendingTaskFlow.images];
  [images[index], images[nextIndex]] = [images[nextIndex], images[index]];
  state.pendingTaskFlow.images = images;
  state.pendingTaskFlow.image = images[0];
  if (state.editingTaskFlowCard) {
    state.editingTaskFlowCard.images = images;
    state.editingTaskFlowCard.image = images[0];
  }

  els.summaryPreview.innerHTML = renderTaskFlowDetailMarkup(state.pendingTaskFlow, {
    isChecklist: true,
    isInteractive: false,
    canReorderImages: true,
  });
  els.summaryPreview.classList.remove("summary-preview-empty");
  els.saveSummaryCard.disabled = false;
  els.cardGalleryStatus.textContent = "画像の順番を変更しました。保存すると反映されます。";
}

async function loadSavedCards() {
  try {
    const localCards = await getCardRecords();
    const cardMap = new Map();
    localCards.filter((card) => card.kind === "task-flow").forEach((card) => cardMap.set(card.id, card));
    const cards = [...cardMap.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    state.savedCards = cards;
    renderCardGallery(cards);
    renderExecutionView();
  } catch (error) {
    els.completedGalleryStatus.textContent = error.message;
  }
}

function renderCardGallery(cards) {
  els.cardGallery.innerHTML = "";
  els.completedGalleryStatus.textContent = `${cards.length}件`;

  if (!cards.length) {
    const empty = document.createElement("p");
    empty.textContent = "まとめるタブで保存すると、ここに完成品カードが並びます。";
    els.cardGallery.append(empty);
    return;
  }

  cards.forEach((card) => {
    if (card.kind === "task-flow") {
      els.cardGallery.append(renderCompletedTaskCard(card));
      return;
    }
    els.cardGallery.append(renderRecipeCard(card));
  });
}

function renderCompletedTaskCard(card) {
  const item = document.createElement("article");
  item.className = "saved-card completed-task-card";
  const imageSrc = getCardImages(card)[0] || card.url;
  item.innerHTML = `
    <img src="${imageSrc}" alt="${escapeHtml(card.title)}">
    <div class="saved-card-body">
      <h3>${escapeHtml(card.title)}</h3>
      <div class="saved-card-meta">作成日 ${formatDateTime(card.createdAt)}</div>
      ${renderReferenceUrl(card.referenceUrl)}
      <div class="saved-card-actions">
        <button type="button" data-toggle-task-card-detail="${card.id}" aria-expanded="false">内容を確認</button>
        <button type="button" data-run-task-card="${card.id}">タスクを実行する</button>
        <button type="button" data-edit-task-card="${card.id}">修正</button>
        <button type="button" data-delete-card="${card.id}" data-bundled="${card.bundled ? "true" : "false"}">削除</button>
      </div>
      <div id="task-card-detail-${card.id}" class="completed-task-detail" hidden>
        <div class="completed-task-detail-actions">
          <button type="button" data-edit-task-card="${card.id}">この内容を修正</button>
        </div>
        ${renderTaskFlowDetailMarkup(card, { isChecklist: true, isInteractive: false })}
      </div>
    </div>
  `;
  return item;
}

function renderRecipeCard(card) {
    const item = document.createElement("article");
    item.className = "saved-card";
    const imageSrc = card.image || card.url;
    const benefits = Array.isArray(card.benefits) ? card.benefits : [];
    const benefitOptions = renderBenefitCheckboxMarkup(benefits, `card-${card.id}`, true);
    const cookCount = getCookCount(card);
    item.innerHTML = `
      <img src="${imageSrc}" alt="${escapeHtml(card.title)}">
      <div class="saved-card-body">
        <h3>${escapeHtml(card.title)}</h3>
        <div class="saved-card-meta card-info-row">
          <span>レシピ作成日 ${formatDateTime(card.createdAt)}</span>
          <span>最終調理日 ${formatCookedDate(card.lastCookedAt)}</span>
          <span>累積 ${cookCount}回</span>
        </div>
        <div class="card-benefit-tags" data-card-benefit-tags="${card.id}">${renderCardBenefitTags(benefits)}</div>
        <div class="last-cooked-field">
          <label for="last-cooked-${card.id}">最後に調理した日</label>
          <div class="last-cooked-control">
            <input id="last-cooked-${card.id}" type="date" value="${card.lastCookedAt || ""}" data-last-cooked-input="${card.id}">
            <button type="button" data-save-last-cooked="${card.id}">保存</button>
          </div>
        </div>
        <div class="saved-card-benefits" data-card-benefit-editor="${card.id}">
          <div class="saved-card-benefit-header">
            <button class="benefit-toggle" type="button" data-toggle-card-benefits="${card.id}" aria-expanded="true">↓ 効能一覧</button>
            <button type="button" data-edit-card-benefits="${card.id}">修正</button>
          </div>
          <div class="card-benefit-edit-body" data-card-benefit-body="${card.id}">
            <div class="benefit-options compact" data-card-benefits="${card.id}">
              ${benefitOptions}
            </div>
            <div class="card-benefit-edit-actions">
              <button type="button" data-save-card-benefits="${card.id}" disabled>保存</button>
            </div>
          </div>
        </div>
        <div class="saved-card-actions">
          <button type="button" data-download-completed-card="${card.id}">カードDW</button>
          <button type="button" data-delete-card="${card.id}" data-bundled="${card.bundled ? "true" : "false"}">削除</button>
        </div>
      </div>
    `;
    return item;
}

function parseWorkflowSummary(text, fallbackTitle = "作業フロー") {
  const sourceLines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^-{3,}$/.test(line));
  const sections = splitWorkflowSections(sourceLines);
  const taskSteps = parseStepBlocks(sections.tasks);
  const checklistSteps = parseChecklistBlocks(sections.checklist);
  const title = fallbackTitle || taskSteps[0]?.title || checklistSteps[0]?.title || "作業フロー";

  return {
    title,
    purpose: sections.purpose.join("\n"),
    flow: sections.flow,
    taskSteps,
    checklistSteps,
  };
}

function splitWorkflowSections(sourceLines) {
  const sections = {
    purpose: [],
    flow: [],
    tasks: [],
    checklist: [],
  };
  let current = "purpose";
  sourceLines.forEach((line) => {
    const normalized = line.replace(/^#+\s*/, "");
    if (/^目的$/.test(normalized)) {
      current = "purpose";
      return;
    }
    if (/^全体の流れ$/.test(normalized)) {
      current = "flow";
      return;
    }
    if (/^実行タスク一覧$/.test(normalized)) {
      current = "tasks";
      return;
    }
    if (/^チェックリスト$/.test(normalized)) {
      current = "checklist";
      return;
    }
    if (/^(つまずきやすいポイント|ObsidianとNotionの使い分け|最初にやるべきこと)$/.test(normalized)) {
      current = "other";
      return;
    }
    if (/^(?:#+\s*)?STEP\s*[0-9０-９]+\s*[：:.]/i.test(normalized) && current !== "checklist") {
      current = "tasks";
    }
    if (sections[current]) sections[current].push(line);
  });
  return sections;
}

function parseStepBlocks(linesToParse) {
  const steps = [];
  let current = null;
  linesToParse.forEach((line) => {
    const match = line.match(/^(?:#+\s*)?STEP\s*([0-9０-９]+)\s*[：:.]\s*(.+)$/i);
    if (match) {
      if (current) steps.push(current);
      current = {
        number: normalizeStepNumber(match[1]),
        title: match[2].trim(),
        details: [],
      };
      return;
    }
    if (!current) return;
    current.details.push(line);
  });
  if (current) steps.push(current);
  return steps;
}

function parseChecklistBlocks(linesToParse) {
  return parseStepBlocks(linesToParse).map((step) => {
    const items = [];
    const details = [];
    step.details.forEach((line) => {
      const item = line.match(/^(?:[-*]\s*)?\[\s?[ xX]?\s?\]\s*(.+)$/);
      if (item) {
        items.push(item[1].trim());
      } else {
        details.push(line);
      }
    });
    return { ...step, details, items };
  });
}

function normalizeStepNumber(value) {
  return String(value).replace(/[０-９]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0));
}

function renderTaskFlowCard(card) {
  const item = document.createElement("article");
  item.className = "saved-card task-flow-card";
  item.innerHTML = renderTaskFlowDetailMarkup(card, { isChecklist: true, isInteractive: true });
  return item;
}

function renderTaskFlowDetailMarkup(card, options = {}) {
  const { isChecklist = true, isInteractive = true, canReorderImages = false } = options;
  const summary = card.summary || parseWorkflowSummary(card.workflowText || "");
  const imageSrc = getCardImages(card)[0] || card.url;
  return `
    <div class="task-flow-hero">
      <img class="task-flow-zoom-image" src="${imageSrc}" alt="${escapeHtml(summary.title)}" data-zoom-image>
      <div>
        <p class="saved-card-meta">作成日 ${formatDateTime(card.createdAt)}</p>
        <h3>${escapeHtml(card.title || summary.title)}</h3>
        ${renderReferenceUrl(card.referenceUrl)}
      </div>
    </div>
    ${renderTaskFlowImages(card, canReorderImages)}
    ${renderPurposeSection(summary)}
    ${renderTaskMemoSection(card, isInteractive)}
    ${isChecklist ? renderStepSection("チェックリスト", summary.checklistSteps, card, true, isInteractive) : ""}
  `;
}

function renderReferenceUrl(url) {
  if (!url) return "";
  const safeUrl = escapeHtml(url);
  return `<a class="reference-url" href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeUrl}</a>`;
}

function getCardImages(card) {
  if (Array.isArray(card.images) && card.images.length) return card.images;
  if (card.image) return [card.image];
  if (card.url) return [card.url];
  return [];
}

function renderTaskFlowImages(card, canReorderImages = false) {
  const images = getCardImages(card);
  if (images.length <= 1) return "";
  return `
    <section class="task-flow-images">
      <h4>添付画像</h4>
      <div>
        ${images
          .map(
            (image, index) => `
              <figure>
                <img class="task-flow-zoom-image" src="${image}" alt="${escapeHtml(card.title)} ${index + 1}" data-zoom-image>
                ${
                  canReorderImages
                    ? `<div class="image-order-actions">
                        <button type="button" data-reorder-task-image="${index}" data-direction="-1" ${index === 0 ? "disabled" : ""}>左へ</button>
                        <button type="button" data-reorder-task-image="${index}" data-direction="1" ${index === images.length - 1 ? "disabled" : ""}>右へ</button>
                      </div>`
                    : ""
                }
                <figcaption>${index === 0 ? "代表画像" : `画像 ${index + 1}`}</figcaption>
              </figure>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

function renderPurposeSection(summary) {
  const purpose = summary.purpose ? `<p>${escapeHtml(summary.purpose).replace(/\n/g, "<br>")}</p>` : "";
  const flow = summary.flow.length
    ? `<ol>${summary.flow.map((line) => `<li>${escapeHtml(line.replace(/^[-・]\s*/, ""))}</li>`).join("")}</ol>`
    : "";
  if (!purpose && !flow) return "";
  return `
    <section class="flow-overview">
      ${purpose ? `<h4>目的</h4>${purpose}` : ""}
      ${flow ? `<h4>全体の流れ</h4>${flow}` : ""}
    </section>
  `;
}

function renderTaskMemoSection(card, isInteractive = true) {
  const memo = card.userMemo || "";
  const disabled = isInteractive && card.id ? "" : "disabled";
  return `
    <section class="task-memo-section">
      <div class="task-memo-header">
        <h4>気づいたことメモ</h4>
        <span>作業中に気づいた点を残せます</span>
      </div>
      <textarea data-task-memo="${escapeHtml(card.id || "")}" rows="5" ${disabled} placeholder="例：次回注意すること、詰まったところ、あとで確認すること">${escapeHtml(memo)}</textarea>
      <div class="task-memo-status" data-task-memo-status="${escapeHtml(card.id || "")}"></div>
    </section>
  `;
}

function getZoomImagesFromImage(image) {
  const scope = image.closest(".execution-detail, .completed-task-detail, .task-flow-card, .summary-preview-panel") || document;
  const seen = new Set();
  return Array.from(scope.querySelectorAll("[data-zoom-image]"))
    .map((item) => ({ src: item.src, alt: item.alt || "拡大画像" }))
    .filter((item) => {
      if (seen.has(item.src)) return false;
      seen.add(item.src);
      return true;
    });
}

function renderImageZoom() {
  if (!els.imageZoomPreview || !state.zoomImages.length) return;
  const image = state.zoomImages[state.zoomImageIndex];
  els.imageZoomPreview.src = image.src;
  els.imageZoomPreview.alt = image.alt;
  if (els.imageZoomCounter) {
    els.imageZoomCounter.textContent = `${state.zoomImageIndex + 1} / ${state.zoomImages.length}`;
  }
  const hasMultipleImages = state.zoomImages.length > 1;
  els.prevImageZoom.hidden = !hasMultipleImages;
  els.nextImageZoom.hidden = !hasMultipleImages;
}

function moveImageZoom(direction) {
  if (!state.zoomImages.length) return;
  state.zoomImageIndex = (state.zoomImageIndex + direction + state.zoomImages.length) % state.zoomImages.length;
  renderImageZoom();
}

function openImageZoom(image) {
  if (!els.imageZoomModal || !els.imageZoomPreview) return;
  state.zoomImages = getZoomImagesFromImage(image);
  state.zoomImageIndex = Math.max(
    0,
    state.zoomImages.findIndex((item) => item.src === image.src),
  );
  renderImageZoom();
  els.imageZoomModal.hidden = false;
  document.body.classList.add("image-zoom-open");
}

function closeImageZoom() {
  if (!els.imageZoomModal || !els.imageZoomPreview) return;
  els.imageZoomModal.hidden = true;
  els.imageZoomPreview.removeAttribute("src");
  els.imageZoomPreview.alt = "";
  state.zoomImages = [];
  state.zoomImageIndex = 0;
  document.body.classList.remove("image-zoom-open");
}

function renderStepSection(title, steps, card, isChecklist, isInteractive = true) {
  if (!steps.length) return "";
  return `
    <section class="flow-step-section">
      <h4>${escapeHtml(title)}</h4>
      <div class="flow-step-list">
        ${steps.map((step, index) => renderFlowStep(step, card, isChecklist, index, isInteractive)).join("")}
      </div>
    </section>
  `;
}

function renderFlowStep(step, card, isChecklist, index, isInteractive = true) {
  const detailLines = step.details || [];
  const stepKey = `task-${index}`;
  const isTaskStep = !isChecklist;
  const checkedSteps = card.checkedSteps || {};
  const checkedItems = card.checkedItems || {};
  const isStepCompleted = Boolean(checkedSteps[stepKey]);
  const stepCheck = isTaskStep
    ? `<label class="flow-step-check" title="このSTEPを完了にする">
        <input type="checkbox" ${isStepCompleted ? "checked" : ""} ${isInteractive ? "" : "disabled"} data-flow-step-check="${card.id || ""}" data-step-key="${stepKey}">
      </label>`
    : "";
  const details = detailLines.length
    ? `<div class="flow-step-details">${detailLines
        .map((line, detailIndex) => {
          if (!isTaskStep) return `<p>${escapeHtml(line)}</p>`;
          const detailKey = `task-${index}-detail-${detailIndex}`;
          const checked = Boolean(checkedItems[detailKey]);
          return `
            <label class="flow-check-item flow-detail-check ${checked ? "completed" : ""}">
              <input type="checkbox" ${checked ? "checked" : ""} ${isInteractive ? "" : "disabled"} data-flow-check="${card.id || ""}" data-check-key="${detailKey}">
              <span>${escapeHtml(line)}</span>
            </label>
          `;
        })
        .join("")}</div>`
    : "";
  const checklist = isChecklist ? renderChecklistItems(step, card, index, isInteractive) : "";
  return `
    <details class="flow-step ${isTaskStep ? "task-step" : ""} ${isStepCompleted ? "completed" : ""}" ${index === 0 ? "open" : ""}>
      <summary>
        ${stepCheck}
        <span>STEP ${escapeHtml(step.number)}</span>
        <strong>${escapeHtml(step.title)}</strong>
      </summary>
      ${details}
      ${checklist}
    </details>
  `;
}

function renderChecklistItems(step, card, stepIndex, isInteractive = true) {
  if (!step.items?.length) return "";
  const checkedItems = card.checkedItems || {};
  return `
    <div class="flow-checklist">
      ${step.items
        .map((item, itemIndex) => {
          const key = `${stepIndex}-${itemIndex}`;
          const checked = Boolean(checkedItems[key]);
          return `
            <label class="flow-check-item ${checked ? "completed" : ""}">
              <input type="checkbox" ${checked ? "checked" : ""} ${isInteractive ? "" : "disabled"} data-flow-check="${card.id || ""}" data-check-key="${key}">
              <span>${escapeHtml(item)}</span>
            </label>
          `;
        })
        .join("")}
    </div>
  `;
}

function runTaskCard(cardId) {
  state.activeTaskCardId = cardId;
  renderExecutionView();
  switchTab("execute");
}

function renderExecutionView() {
  if (!els.executionContent) return;
  const card = findSavedCard(state.activeTaskCardId);
  if (!card) {
    els.executionTitle.textContent = "実行中の画面";
    els.executionStatus.textContent = "完成品カードから「タスクを実行する」を押してください。";
    els.executionContent.textContent = "実行するカードが選択されていません。";
    els.executionContent.className = "summary-preview-empty";
    els.executionSaveMessage.textContent = "";
    els.saveExecutionProgress.disabled = true;
    return;
  }

  els.executionTitle.textContent = card.title;
  els.executionStatus.textContent = getExecutionProgressLabel(card);
  els.executionSaveMessage.textContent = "";
  els.executionContent.className = "execution-detail";
  els.executionContent.innerHTML = renderTaskFlowDetailMarkup(card, { isChecklist: true, isInteractive: true });
  els.saveExecutionProgress.disabled = false;
}

function getExecutionProgressLabel(card) {
  const total = getChecklistItemCount(card);
  const done = Object.keys(card.checkedItems || {}).length;
  if (!total) return "チェックリストがありません";
  return `${done} / ${total} 完了`;
}

function getChecklistItemCount(card) {
  const summary = card.summary || parseWorkflowSummary(card.workflowText || "", card.title);
  return summary.checklistSteps.reduce((total, step) => total + (step.items?.length || 0), 0);
}

async function saveExecutionProgress() {
  const card = findSavedCard(state.activeTaskCardId);
  if (!card) return;
  els.executionSaveMessage.textContent = "保存中...";
  const saved = await updateCompletedCard(
    card.id,
    {
      checkedItems: card.checkedItems || {},
      checkedSteps: card.checkedSteps || {},
      updatedAt: new Date().toISOString(),
    },
    false,
  );
  els.executionStatus.textContent = saved ? `保存しました。${getExecutionProgressLabel(card)}` : "進捗を保存できませんでした";
  els.executionSaveMessage.textContent = saved ? "保存しました" : "保存できませんでした";
}

async function deleteCompletedCard(cardId) {
  if (!confirm("この完成カードを削除しますか？")) return;
  try {
    const bundledCardIds = new Set((await getBundledCards()).map((card) => card.id));
    if (bundledCardIds.has(cardId)) {
      hideBundledCard(cardId);
    } else {
      await deleteCardRecord(cardId);
    }
    await loadSavedCards();
  } catch (error) {
    els.cardGalleryStatus.textContent = error.message;
  }
}

function editCompletedTaskCard(cardId) {
  const card = findSavedCard(cardId);
  if (!card) return;

  const summary = card.summary || parseWorkflowSummary(card.workflowText || "", card.title);
  state.editingTaskFlowId = card.id;
  state.editingTaskFlowCard = card;
  state.pendingTaskFlow = {
    kind: "task-flow",
    title: card.title || summary.title,
    referenceUrl: card.referenceUrl || "",
    image: getCardImages(card)[0] || card.url || "",
    images: getCardImages(card),
    workflowText: card.workflowText || "",
    summary,
    checkedItems: card.checkedItems || {},
    checkedSteps: card.checkedSteps || {},
    userMemo: card.userMemo || "",
  };

  els.taskTitleInput.value = state.pendingTaskFlow.title;
  els.referenceUrlInput.value = state.pendingTaskFlow.referenceUrl;
  els.cardImageInput.value = "";
  els.workflowTextInput.value = state.pendingTaskFlow.workflowText;
  els.summaryPreview.innerHTML = renderTaskFlowDetailMarkup(state.pendingTaskFlow, {
    isChecklist: true,
    isInteractive: false,
    canReorderImages: true,
  });
  els.summaryPreview.classList.remove("summary-preview-empty");
  els.saveCardImage.textContent = "修正内容を確認";
  els.saveSummaryCard.textContent = "修正を保存";
  els.saveSummaryCard.disabled = false;
  els.cancelSummaryEdit.hidden = false;
  els.cardGalleryStatus.textContent = "修正中です。画像は選択しなければ現在の画像を使います。";
  switchTab("summarize");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function toggleCompletedTaskDetail(button) {
  const detail = document.querySelector(`#task-card-detail-${CSS.escape(button.dataset.toggleTaskCardDetail)}`);
  if (!detail) return;
  const shouldOpen = detail.hidden;
  detail.hidden = !shouldOpen;
  button.setAttribute("aria-expanded", String(shouldOpen));
  button.textContent = shouldOpen ? "内容を閉じる" : "内容を確認";
}

function markTaskFlowEditDirty() {
  if (!state.editingTaskFlowId) return;
  els.saveSummaryCard.disabled = true;
  els.cardGalleryStatus.textContent = "修正後は「修正内容を確認」を押してから保存してください。";
}

async function saveLastCookedDate(cardId, lastCookedAt) {
  if (!lastCookedAt) {
    els.cardGalleryStatus.textContent = "最後に調理した日を入力してください";
    return;
  }

  try {
    const [bundledCards, localCards] = await Promise.all([getBundledCards(), getCardRecords()]);
    const localCard = localCards.find((card) => card.id === cardId);
    if (localCard) {
      await putCardRecord({
        ...localCard,
        lastCookedAt,
        cookCount: getCookCount(localCard) + 1,
      });
      await loadSavedCards();
      return;
    }

    const bundledCard = bundledCards.find((card) => card.id === cardId);
    if (!bundledCard) return;

    await putCardRecord({
      ...bundledCard,
      image: bundledCard.url,
      lastCookedAt,
      cookCount: getCookCount(bundledCard) + 1,
      bundled: false,
    });
    await loadSavedCards();
  } catch (error) {
    els.cardGalleryStatus.textContent = error.message;
  }
}

async function updateCompletedCardBenefits(cardId, benefits) {
  const saved = await updateCompletedCard(cardId, { benefits }, false);
  if (!saved) return;

  const tagContainer = els.cardGallery.querySelector(`[data-card-benefit-tags="${cardId}"]`);
  if (tagContainer) {
    tagContainer.innerHTML = renderCardBenefitTags(benefits);
  }
  setCardBenefitEditorState(cardId, false);
  els.cardGalleryStatus.textContent = "効能を保存しました";
}

async function updateTaskFlowCheck(cardId, key, isChecked) {
  const card = findSavedCard(cardId);
  if (!card) return;
  const checkedItems = { ...(card.checkedItems || {}) };
  if (isChecked) {
    checkedItems[key] = true;
  } else {
    delete checkedItems[key];
  }
  await updateCompletedCard(cardId, { checkedItems }, false);
  card.checkedItems = checkedItems;
  syncTaskFlowPreviewCard(cardId, { checkedItems });
  if (state.activeTaskCardId === cardId) {
    els.executionStatus.textContent = getExecutionProgressLabel(card);
  }
}

async function updateTaskFlowStepCheck(cardId, key, isChecked) {
  const card = findSavedCard(cardId);
  if (!card) return;
  const checkedSteps = { ...(card.checkedSteps || {}) };
  if (isChecked) {
    checkedSteps[key] = true;
  } else {
    delete checkedSteps[key];
  }
  await updateCompletedCard(cardId, { checkedSteps }, false);
  card.checkedSteps = checkedSteps;
  syncTaskFlowPreviewCard(cardId, { checkedSteps });
  if (state.activeTaskCardId === cardId) {
    els.executionStatus.textContent = getExecutionProgressLabel(card);
  }
}

function syncTaskFlowPreviewCard(cardId, updates) {
  if (state.pendingTaskFlow && state.editingTaskFlowId === cardId) {
    Object.assign(state.pendingTaskFlow, updates);
  }
  if (state.editingTaskFlowCard?.id === cardId) {
    Object.assign(state.editingTaskFlowCard, updates);
  }
}

function setTaskMemoStatus(cardId, message) {
  document.querySelectorAll(`[data-task-memo-status="${CSS.escape(cardId)}"]`).forEach((status) => {
    status.textContent = message;
  });
}

function updateTaskMemo(cardId, memo) {
  const card = findSavedCard(cardId);
  if (!card) return;
  card.userMemo = memo;
  syncTaskFlowPreviewCard(cardId, { userMemo: memo });
  clearTimeout(state.memoSaveTimers[cardId]);
  setTaskMemoStatus(cardId, "保存中...");
  state.memoSaveTimers[cardId] = setTimeout(async () => {
    const saved = await updateCompletedCard(cardId, { userMemo: memo, updatedAt: new Date().toISOString() }, false);
    setTaskMemoStatus(cardId, saved ? "保存しました" : "保存できませんでした");
  }, 450);
}

async function updateCompletedCard(cardId, updates, shouldReload = true) {
  try {
    const [bundledCards, localCards] = await Promise.all([getBundledCards(), getCardRecords()]);
    const localCard = localCards.find((card) => card.id === cardId);
    if (localCard) {
      await putCardRecord({ ...localCard, ...updates });
      if (shouldReload) await loadSavedCards();
      return true;
    }

    const bundledCard = bundledCards.find((card) => card.id === cardId);
    if (!bundledCard) return false;

    await putCardRecord({
      ...bundledCard,
      image: bundledCard.url,
      ...updates,
      bundled: false,
    });
    if (shouldReload) await loadSavedCards();
    return true;
  } catch (error) {
    els.cardGalleryStatus.textContent = error.message;
    return false;
  }
}

function renderCardBenefitTags(benefits) {
  return benefits.length
    ? benefits.map((benefit) => `<span>${escapeHtml(benefit)}</span>`).join("")
    : `<span class="empty-card-benefit">未設定</span>`;
}

function getCookCount(card) {
  const count = Number(card.cookCount);
  if (Number.isFinite(count) && count > 0) return Math.floor(count);
  return card.lastCookedAt ? 1 : 0;
}

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "未設定";
  return date.toLocaleString("ja-JP");
}

function formatCookedDate(value) {
  if (!value) return "未設定";
  return value.replaceAll("-", "/");
}

function findSavedCard(cardId) {
  return state.savedCards.find((card) => card.id === cardId);
}

function loadCanvasImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("保存用画像を読み込めませんでした"));
    img.src = src;
  });
}

function getWrappedLines(localCtx, text, maxWidth, font) {
  localCtx.font = font;
  const lines = [];
  String(text || "").split("\n").forEach((sourceLine) => {
    let line = "";
    for (const char of sourceLine) {
      const testLine = line + char;
      if (localCtx.measureText(testLine).width > maxWidth && line) {
        lines.push(line);
        line = char;
      } else {
        line = testLine;
      }
    }
    if (line) lines.push(line);
  });
  return lines.length ? lines : [""];
}

function getTagRows(localCtx, tags, maxWidth) {
  const rows = [[]];
  let rowWidth = 0;

  tags.forEach((tag) => {
    const tagWidth = Math.ceil(localCtx.measureText(tag).width) + 44;
    const gap = rows[rows.length - 1].length ? 10 : 0;
    if (rowWidth + gap + tagWidth > maxWidth && rows[rows.length - 1].length) {
      rows.push([tag]);
      rowWidth = tagWidth;
    } else {
      rows[rows.length - 1].push(tag);
      rowWidth += gap + tagWidth;
    }
  });

  return rows;
}

async function downloadCompletedCard(cardId) {
  const card = findSavedCard(cardId);
  if (!card) return;

  try {
    const imageSrc = card.image || card.url;
    const img = await loadCanvasImage(imageSrc);
    const benefits = Array.isArray(card.benefits) && card.benefits.length ? card.benefits : ["未設定"];
    const outputWidth = 1200;
    const margin = 44;
    const imageHeight = Math.round((img.height / img.width) * outputWidth);
    const canvas = document.createElement("canvas");
    const localCtx = canvas.getContext("2d");

    localCtx.font = "900 38px system-ui";
    const titleLines = getWrappedLines(localCtx, card.title, outputWidth - margin * 2, "900 38px system-ui");
    localCtx.font = "900 25px system-ui";
    const tagRows = getTagRows(localCtx, benefits, outputWidth - margin * 2);
    const infoHeight = 48 + titleLines.length * 48 + 42 + tagRows.length * 46 + 34;

    canvas.width = outputWidth;
    canvas.height = imageHeight + infoHeight;
    localCtx.fillStyle = "#fffdf7";
    localCtx.fillRect(0, 0, canvas.width, canvas.height);
    localCtx.drawImage(img, 0, 0, outputWidth, imageHeight);

    const infoY = imageHeight;
    localCtx.fillStyle = "#fff";
    localCtx.fillRect(0, infoY, outputWidth, infoHeight);

    let y = infoY + 58;
    localCtx.fillStyle = "#2b2118";
    localCtx.font = "900 38px system-ui";
    titleLines.forEach((line) => {
      localCtx.fillText(line, margin, y);
      y += 48;
    });

    localCtx.fillStyle = "#6f665c";
    localCtx.font = "700 24px system-ui";
    localCtx.fillText(
      `レシピ作成日 ${formatDateTime(card.createdAt)}   最終調理日 ${formatCookedDate(card.lastCookedAt)}   累積 ${getCookCount(card)}回`,
      margin,
      y + 4,
    );
    y += 48;

    localCtx.font = "900 25px system-ui";
    tagRows.forEach((row) => {
      let x = margin;
      row.forEach((tag) => {
        const tagWidth = Math.ceil(localCtx.measureText(tag).width) + 44;
        localCtx.fillStyle = tag === "未設定" ? "#f8f3ea" : "#edf5df";
        roundRect(localCtx, x, y - 28, tagWidth, 36, 18, true, false);
        localCtx.fillStyle = tag === "未設定" ? "#7b7166" : "#3f8d37";
        localCtx.fillText(tag, x + 22, y - 3);
        x += tagWidth + 10;
      });
      y += 46;
    });

    const link = document.createElement("a");
    link.download = escapeFilename(card.title);
    link.href = canvas.toDataURL("image/png");
    link.click();
  } catch (error) {
    els.cardGalleryStatus.textContent = error.message;
  }
}

function setCardBenefitEditorState(cardId, isEditing) {
  const editor = els.cardGallery.querySelector(`[data-card-benefit-editor="${cardId}"]`);
  if (!editor) return;

  editor.classList.toggle("editing", isEditing);
  editor.querySelectorAll(`[data-card-benefits="${cardId}"] input`).forEach((input) => {
    input.disabled = !isEditing;
  });

  const saveButton = editor.querySelector(`[data-save-card-benefits="${cardId}"]`);
  if (saveButton) saveButton.disabled = !isEditing;

  const editButton = editor.querySelector(`[data-edit-card-benefits="${cardId}"]`);
  if (editButton) {
    editButton.disabled = isEditing;
    editButton.textContent = isEditing ? "修正中" : "修正";
  }
}

function toggleCardBenefitList(cardId) {
  const editor = els.cardGallery.querySelector(`[data-card-benefit-editor="${cardId}"]`);
  const body = els.cardGallery.querySelector(`[data-card-benefit-body="${cardId}"]`);
  const toggleButton = els.cardGallery.querySelector(`[data-toggle-card-benefits="${cardId}"]`);
  if (!editor || !body || !toggleButton) return;

  const willCollapse = !body.hidden;
  body.hidden = willCollapse;
  editor.classList.toggle("collapsed", willCollapse);
  toggleButton.setAttribute("aria-expanded", String(!willCollapse));
  toggleButton.textContent = willCollapse ? "→ 効能一覧" : "↓ 効能一覧";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[char];
  });
}

function escapeFilename(value) {
  const safeName = String(value).replace(/[\\/:*?"<>|]/g, "_").trim() || "recipe-card";
  return `${safeName}.png`;
}

function generatePromptTexts() {
  const title = els.promptTitleInput.value.trim() || "この実行タスク";
  const reportText = els.promptStepsInput.value.trim();

  els.gptPromptOutput.value = `あなたは、動画学習の内容を「実際に手を動かして再現できるタスク」に分解するアシスタントです。

以下の3つの情報をもとに、初心者でも1から順番に実行できるように、作業タスクを整理してください。

【入力情報】

1. 実行タスク名
これは「最終的に何ができるようになりたいか」を表します。

2. NotebookLMで作成した動画の詳細レポート
動画全体の内容、重要ポイント、手順、注意点、背景知識が含まれています。

3. 動画の重要箇所のスクリーンショット
画面操作、設定画面、ボタン位置、作業の流れを理解するための補足情報です。


【あなたにやってほしいこと】

上記3つの情報を統合して、動画で学んだ内容を「実行順のタスクフロー」に変換してください。

単なる要約ではなく、実際に作業する人が上から順番に進めれば完了できる形にしてください。

スクリーンショットから読み取れる画面操作やボタン名、設定項目、注意点もできるだけ反映してください。

情報が不足している部分は、無理に断定せず「要確認」と書いてください。


【出力形式】

## 目的

この作業で最終的にできるようになることを、1〜2文で説明してください。


## 全体の流れ

作業全体を大きく3〜6ステップに分けて、流れがわかるように箇条書きでまとめてください。


## 実行タスク一覧

以下の形式で、作業順にタスクを分解してください。

### STEP 1：〇〇する

- やること：
- 具体的な操作：
- 確認ポイント：
- 注意点：
- 完了条件：

### STEP 2：〇〇する

- やること：
- 具体的な操作：
- 確認ポイント：
- 注意点：
- 完了条件：

必要な分だけSTEPを増やしてください。


## つまずきやすいポイント

初心者が間違えやすい点、見落としやすい設定、注意すべき操作を箇条書きでまとめてください。


## 最初にやるべきこと

今すぐ取りかかるなら、最初の1アクションとして何をすべきかを具体的に書いてください。


【出力ルール】

- 初心者にもわかる言葉で書く
- 抽象的な説明だけで終わらせない
- 「確認する」「設定する」だけでなく、何をどう確認・設定するのかを書く
- 作業順が前後しないように整理する
- スクリーンショットの内容とレポート内容が食い違う場合は、その旨を書く
- 不明点は推測で断定せず「要確認」と書く
- 最終的に、上から順番に読めばその作業を再現できる形にする


最後に、各STEPをさらに細かいチェックリスト形式にしてください。

例：
- [ ] 〇〇を開く
- [ ] 〇〇をクリックする
- [ ] 〇〇が表示されていることを確認する
- [ ] 〇〇を保存する


今回依頼する 業務タスクの内容

実行タスク:
${title}

NotebookLMのレポート:
${reportText || "（NotebookLMのレポートの入力内容）"}`;
}

function generateImagePromptText() {
  const title = els.promptTitleInput.value.trim() || "この実行タスク";
  const procedureText = els.completedProcedureInput.value.trim();

  if (!procedureText) {
    els.tsussyPromptOutput.value = "先に、Claudeで作成した作業手順書を左下の枠に貼り付けてください。";
    return;
  }

  els.tsussyPromptOutput.value = `あなたは、作業手順書と添付スクリーンショットをもとに、学習・実行用の画像を設計するアシスタントです。

これから、以下の3つの情報を提示します。

1. 実行タスク名（何ができるようになりたいか）
2. AIが生成した作業手順書
3. 動画の重要箇所のスクリーンショット

スクリーンショットは、このチャットに画像として添付します。

この3つの内容を統合して、画像生成AIにそのまま渡せる「画像生成用プロンプト」を作成してください。

【実行タスク名】
${title}

【AIが生成した作業手順書】
${procedureText}

【添付するスクリーンショット】
このチャットに添付した画像を参照してください。
画面構成、ボタン名、設定項目、操作順、重要なUIの見た目をできるだけ反映してください。

【絶対に作成したい画像】

次の2種類を必ず分けて作成してください。
STEP別画像だけで終わらせないでください。
最初に必ず「全体概要カード」を1枚作成してください。

1. 全体概要カード：1枚
- これはSTEP別カードとは別物です
- 1枚の画像を4分割レイアウトにする
- 4つの区画で、作業の目的、全体の流れ、重要ポイント、最終的にできることをまとめる
- 個別STEPの細かい操作説明ではなく、「この作業全体が何をするものか」が一目でわかる俯瞰画像にする
- 実行タスク名を大きく入れる
- 画像のタイトルには「全体概要」「はじめに」「この作業でできること」など、概要カードだとわかる表現を入れる

2. STEP別作業カード：必要枚数
- 1枚の画像を4分割レイアウトにする
- 1枚につき必ず最大4STEPまで入れる
- STEPを4つごとに区切って、全STEPを漏れなく分割する
- 例：STEP 1〜4、STEP 5〜8、STEP 9〜12、STEP 13〜16、STEP 17〜20
- それぞれの区画に、STEPごとの代表的な作業イメージを入れる
- 添付スクリーンショットから読み取れるUIや操作場面を反映する

今回の作成枚数の考え方:
- 全体概要カードは必ず1枚
- STEP別作業カードは、STEP4つごとに1枚
- 合計枚数 = 1 + ceil(STEP数 / 4)
- STEPが10個ある場合は、全体概要1枚 + STEP別3枚 = 合計4枚
  - 画像1：全体概要カード
  - 画像2：STEP 1〜4
  - 画像3：STEP 5〜8
  - 画像4：STEP 9〜10
- STEPが20個ある場合は、全体概要1枚 + STEP別5枚 = 合計6枚
  - 画像1：全体概要カード
  - 画像2：STEP 1〜4
  - 画像3：STEP 5〜8
  - 画像4：STEP 9〜12
  - 画像5：STEP 13〜16
  - 画像6：STEP 17〜20

【画像の方向性】

- 実行タスク名が主役として伝わる
- 初心者が見ても作業の流れを理解できる
- 業務用の手順書カードとして使える、見やすく整理されたデザイン
- 文字は大きく、短く、読みやすい
- 余計な装飾よりも、作業内容と操作イメージのわかりやすさを優先する
- 画面UIを描く場合は、添付スクリーンショットの雰囲気を参考にする

【重要な制約】

- 全体概要カードを省略しない
- 全体概要カードをSTEP別カードの1枚目として扱わない
- STEP別カードだけを3枚作るのは禁止
- 必ず「全体概要カード1枚 + STEP4つごとのSTEP別カード」の構成にする
- 画像生成AIが複数画像を作れる場合は、全体概要カードから順番に生成する
- 一度に複数画像を生成できない場合は、まず「全体概要カード」の画像生成プロンプトを最初に出力し、その後にSTEP別カードのプロンプトを続ける

【出力してほしい形式】

以下のように、画像ごとに分けて出力してください。

## 画像1：全体概要4分割画像用プロンプト
そのまま画像生成AIに貼り付けられる文章

## 画像2：STEP 1〜4 作業イメージ4分割画像用プロンプト
そのまま画像生成AIに貼り付けられる文章

## 画像3：STEP 5〜8 作業イメージ4分割画像用プロンプト
そのまま画像生成AIに貼り付けられる文章

## 画像4：STEP 9以降 作業イメージ4分割画像用プロンプト
そのまま画像生成AIに貼り付けられる文章

以降もSTEPが続く場合は、STEP4つごとに画像5、画像6...として同じ形式で追加してください。

必要であれば、画像生成時に失敗しやすい点や、追加で添付した方がよいスクリーンショットも最後に短く補足してください。`;
}

function parseBenefitOptions() {
  return Array.from(
    new Set(
      els.promptBenefitsInput.value
        .split(/[\s、,]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

function getCheckedValues(container) {
  return Array.from(container.querySelectorAll("input:checked")).map((input) => input.value);
}

function clearCheckedValues(container) {
  container.querySelectorAll("input:checked").forEach((input) => {
    input.checked = false;
  });
}

function getSelectedBenefits() {
  return getCheckedValues(els.benefitOptions);
}

function updateSelectedBenefitsDisplay() {
  const selectedBenefits = getSelectedBenefits();
  els.selectedBenefits.textContent = selectedBenefits.length ? selectedBenefits.join(" / ") : "未選択";
}

function syncImagePromptTaskTitle() {
  if (!els.imagePromptTaskTitle) return;
  els.imagePromptTaskTitle.value = els.promptTitleInput.value.trim() || "この実行タスク";
}

function updateCardSelectedBenefitsDisplay() {
  if (!els.cardBenefitOptions || !els.cardSelectedBenefits) return;
  const selectedBenefits = getCheckedValues(els.cardBenefitOptions);
  els.cardSelectedBenefits.textContent = selectedBenefits.length ? selectedBenefits.join(" / ") : "未選択";
}

function renderBenefitCheckboxMarkup(selectedValues = [], namePrefix = "benefit", isDisabled = false) {
  const selected = new Set(selectedValues);
  return parseBenefitOptions()
    .map((option) => {
      const checked = selected.has(option) ? " checked" : "";
      const disabled = isDisabled ? " disabled" : "";
      const value = escapeHtml(option);
      return `<label class="benefit-option"><input type="checkbox" name="${escapeHtml(namePrefix)}" value="${value}"${checked}${disabled}>${value}</label>`;
    })
    .join("");
}

function renderBenefitOptions() {
  const selectedValues = new Set(getSelectedBenefits());
  const options = parseBenefitOptions();

  els.benefitOptions.innerHTML = renderBenefitCheckboxMarkup([...selectedValues], "prompt-benefit");

  if (!options.length) {
    els.benefitOptions.innerHTML = `<p class="empty-benefits">効能候補を編集して入力してください。</p>`;
  }

  updateSelectedBenefitsDisplay();
}

async function copyPromptText(targetId) {
  const target = document.querySelector(`#${targetId}`);
  if (!target) return;
  target.select();
  await navigator.clipboard.writeText(target.value);
}

function toggleBenefitsEditing() {
  const isLocked = els.promptBenefitsInput.readOnly;
  els.promptBenefitsInput.readOnly = !isLocked;
  els.editBenefits.textContent = isLocked ? "固定" : "編集";
  els.promptBenefitsInput.classList.toggle("editable", isLocked);
  if (isLocked) {
    els.promptBenefitsInput.focus();
  } else {
    renderBenefitOptions();
  }
}

function resetPromptBuilder() {
  els.promptTitleInput.value = "";
  els.promptStepsInput.value = "";
  els.gptPromptOutput.value = "";
  els.tsussyPromptOutput.value = "";
  els.completedProcedureInput.value = "";
  clearCheckedValues(els.benefitOptions);
  updateSelectedBenefitsDisplay();
  syncImagePromptTaskTitle();
}

function setCropStatus(message) {
  els.cropStatus.textContent = message;
}

function setPdfStatus(message) {
  els.pdfPageStatus.textContent = message;
}

function getPdfPagesPerImage() {
  const value = Math.floor(Number(els.pdfPagesPerImage.value) || 8);
  return Math.min(Math.max(value, 1), 24);
}

function getPdfPageGroups() {
  const pagesPerImage = getPdfPagesPerImage();
  const pages = [];
  for (let i = 0; i < state.pdfImages.length; i += pagesPerImage) {
    pages.push(state.pdfImages.slice(i, i + pagesPerImage));
  }
  return { pages, pagesPerImage };
}

function getCropCanvasPoint(event) {
  const rect = els.cropPreviewCanvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * els.cropPreviewCanvas.width;
  const y = ((event.clientY - rect.top) / rect.height) * els.cropPreviewCanvas.height;
  return {
    x: Math.min(Math.max(x, 0), els.cropPreviewCanvas.width),
    y: Math.min(Math.max(y, 0), els.cropPreviewCanvas.height),
  };
}

function normalizeCropSelection(start, end) {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  return {
    x,
    y,
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

function updateCropSelectionElement() {
  const selection = state.cropSelection;
  if (!selection || selection.width < 4 || selection.height < 4) {
    els.cropSelection.hidden = true;
    return;
  }

  const scaleX = els.cropPreviewCanvas.clientWidth / els.cropPreviewCanvas.width;
  const scaleY = els.cropPreviewCanvas.clientHeight / els.cropPreviewCanvas.height;
  els.cropSelection.hidden = false;
  els.cropSelection.style.left = `${selection.x * scaleX}px`;
  els.cropSelection.style.top = `${selection.y * scaleY}px`;
  els.cropSelection.style.width = `${selection.width * scaleX}px`;
  els.cropSelection.style.height = `${selection.height * scaleY}px`;
}

function drawCropPreview() {
  const video = els.cropVideoProbe;
  if (!video.videoWidth || !video.videoHeight) return;
  const canvas = els.cropPreviewCanvas;
  const localCtx = canvas.getContext("2d");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  localCtx.drawImage(video, 0, 0, canvas.width, canvas.height);
  updateCropSelectionElement();
}

async function loadCropVideo() {
  const file = els.cropVideoInput.files?.[0];
  if (!file) return;

  if (state.cropVideoUrl) {
    URL.revokeObjectURL(state.cropVideoUrl);
  }
  state.cropVideoUrl = URL.createObjectURL(file);
  state.cropSelection = null;
  state.cropImages = [];
  state.cropPage = 0;
  renderCropPages();

  const video = els.cropVideoProbe;
  video.src = state.cropVideoUrl;
  video.load();
  setCropStatus("動画を読み込み中...");

  try {
    await waitForVideoEvent(video, "loadedmetadata");
    await seekVideo(video, 0);
    drawCropPreview();
    setCropStatus("切り抜きたい範囲をドラッグで囲んでください");
  } catch (error) {
    setCropStatus(error.message);
  }
}

function startCropSelection(event) {
  if (!els.cropVideoProbe.videoWidth) return;
  state.isSelectingCrop = true;
  state.cropDragStart = getCropCanvasPoint(event);
  state.cropSelection = { x: state.cropDragStart.x, y: state.cropDragStart.y, width: 0, height: 0 };
  updateCropSelectionElement();
}

function moveCropSelection(event) {
  if (!state.isSelectingCrop || !state.cropDragStart) return;
  state.cropSelection = normalizeCropSelection(state.cropDragStart, getCropCanvasPoint(event));
  updateCropSelectionElement();
}

function finishCropSelection() {
  if (!state.isSelectingCrop) return;
  state.isSelectingCrop = false;
  state.cropDragStart = null;
  if (!state.cropSelection || state.cropSelection.width < 8 || state.cropSelection.height < 8) {
    state.cropSelection = null;
    setCropStatus("範囲が小さすぎます。もう一度ドラッグしてください");
  } else {
    setCropStatus(
      `選択範囲 ${Math.round(state.cropSelection.width)} x ${Math.round(state.cropSelection.height)} px`,
    );
  }
  updateCropSelectionElement();
}

async function generateCropImages() {
  const video = els.cropVideoProbe;
  if (!video.videoWidth) {
    setCropStatus("先に動画を選択してください");
    return;
  }
  if (!state.cropSelection) {
    setCropStatus("先に切り抜きたい範囲を囲んでください");
    return;
  }

  const interval = Math.max(1, Number(els.cropIntervalInput.value) || 4);
  const duration = video.duration || 0;
  const times = [];
  for (let t = 0; t < duration; t += interval) {
    times.push(t);
  }
  if (duration > 0.5 && times[times.length - 1] < duration - 0.5) {
    times.push(Math.max(duration - 0.2, 0));
  }

  const selection = state.cropSelection;
  const workCanvas = els.cropWorkCanvas;
  const workCtx = workCanvas.getContext("2d");
  workCanvas.width = Math.round(selection.width);
  workCanvas.height = Math.round(selection.height);
  state.cropImages = [];
  state.cropPage = 0;
  els.generateCrops.disabled = true;

  try {
    for (let index = 0; index < times.length; index += 1) {
      setCropStatus(`${index + 1} / ${times.length} 枚を作成中...`);
      await seekVideo(video, times[index]);
      workCtx.clearRect(0, 0, workCanvas.width, workCanvas.height);
      workCtx.drawImage(
        video,
        selection.x,
        selection.y,
        selection.width,
        selection.height,
        0,
        0,
        workCanvas.width,
        workCanvas.height,
      );
      state.cropImages.push({
        id: crypto.randomUUID(),
        time: times[index],
        dataUrl: workCanvas.toDataURL("image/png"),
      });
    }
    setCropStatus(`${state.cropImages.length} 枚作成しました`);
    renderCropPages();
  } catch (error) {
    setCropStatus(error.message);
  } finally {
    els.generateCrops.disabled = false;
  }
}

function renderCropPages() {
  const pages = [];
  for (let i = 0; i < state.cropImages.length; i += 8) {
    pages.push(state.cropImages.slice(i, i + 8));
  }
  els.cropPageStatus.textContent = `${state.cropImages.length}枚 / ${pages.length}ページ`;
  els.cropPager.innerHTML = "";
  els.cropPages.innerHTML = "";

  if (!pages.length) {
    els.cropPages.innerHTML = '<p class="empty">作成した画像がここに表示されます。</p>';
    return;
  }

  pages.forEach((_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${index + 1}`;
    button.className = index === state.cropPage ? "active" : "";
    button.addEventListener("click", () => {
      state.cropPage = index;
      renderCropPages();
    });
    els.cropPager.append(button);
  });

  state.cropPage = Math.min(state.cropPage, pages.length - 1);
  const page = pages[state.cropPage] || pages[0];
  const pageEl = document.createElement("section");
  pageEl.className = "crop-page";
  pageEl.innerHTML = `
    <div class="crop-page-header">
      <h3>${state.cropPage + 1}ページ目</h3>
      <div class="crop-page-actions">
        <button type="button" data-download-all-crop-pages>全ページをダウンロード</button>
        <button type="button" data-download-crop-page="${state.cropPage}">このページをダウンロード</button>
      </div>
    </div>
    <div class="crop-image-grid"></div>
  `;
  const grid = pageEl.querySelector(".crop-image-grid");
  page.forEach((image, index) => {
    const imageNumber = state.cropPage * 8 + index + 1;
    const item = document.createElement("article");
    item.className = "crop-image-card";
    item.innerHTML = `
      <button class="crop-delete-button" type="button" data-delete-crop-image="${image.id}" aria-label="この画像を削除">×</button>
      <img src="${image.dataUrl}" alt="切り抜き画像 ${imageNumber}">
      <div>
        <strong>${imageNumber}</strong>
        <span>${formatTime(image.time)}</span>
      </div>
      <a href="${image.dataUrl}" download="crop-${String(imageNumber).padStart(2, "0")}.png">画像保存</a>
    `;
    grid.append(item);
  });
  els.cropPages.append(pageEl);
}

function deleteCropImage(imageId) {
  state.cropImages = state.cropImages.filter((image) => image.id !== imageId);
  const pageCount = Math.ceil(state.cropImages.length / 8);
  state.cropPage = pageCount ? Math.min(state.cropPage, pageCount - 1) : 0;
  renderCropPages();
  setCropStatus(`${state.cropImages.length} 枚にしました`);
}

function drawContainToCanvas(localCtx, img, x, y, w, h) {
  localCtx.fillStyle = "#f1eadf";
  localCtx.fillRect(x, y, w, h);
  const scale = Math.min(w / img.width, h / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  localCtx.drawImage(img, x + (w - drawW) / 2, y + (h - drawH) / 2, drawW, drawH);
}

async function downloadCropPage(pageIndex) {
  const images = state.cropImages.slice(pageIndex * 8, pageIndex * 8 + 8);
  if (!images.length) return;

  const dataUrl = await createCropPageDataUrl(pageIndex, images);
  const filename = `crop-page-${pageIndex + 1}.png`;

  const saved = await saveCropPagesToDesktop([{ filename, dataUrl }], `業務タスクスクショ-${formatDownloadTimestamp()}`);
  if (saved) {
    setCropStatus(`デスクトップに保存しました: ${saved.directory}`);
    return;
  }

  triggerBrowserDownload(filename, dataUrl);
}

async function createCropPageDataUrl(pageIndex, images) {
  const pageCanvas = document.createElement("canvas");
  const localCtx = pageCanvas.getContext("2d");
  const cellW = 520;
  const cellH = 360;
  const gap = 24;
  const margin = 36;
  pageCanvas.width = margin * 2 + cellW * 2 + gap;
  pageCanvas.height = margin * 2 + cellH * 4 + gap * 3;
  localCtx.fillStyle = "#fffdf7";
  localCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

  await Promise.all(
    images.map(
      (image, index) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            const col = index % 2;
            const row = Math.floor(index / 2);
            const x = margin + col * (cellW + gap);
            const y = margin + row * (cellH + gap);
            drawContainToCanvas(localCtx, img, x, y, cellW, cellH - 34);
            localCtx.fillStyle = "#2b2118";
            localCtx.font = "700 22px system-ui";
            localCtx.fillText(`${pageIndex * 8 + index + 1}. ${formatTime(image.time)}`, x, y + cellH - 8);
            resolve();
          };
          img.src = image.dataUrl;
      }),
    ),
  );

  return pageCanvas.toDataURL("image/png");
}

function triggerBrowserDownload(filename, dataUrl) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = dataUrl;
  link.click();
}

function formatDownloadTimestamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(
    date.getMinutes(),
  )}-${pad(date.getSeconds())}`;
}

async function saveCropPagesToDesktop(pages, folderName) {
  try {
    const response = await fetch("/api/crop-pages/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folderName, pages }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || "デスクトップ保存に失敗しました");
    }
    return result;
  } catch (error) {
    console.warn(error);
    return null;
  }
}

async function downloadAllCropPages() {
  const pageCount = Math.ceil(state.cropImages.length / 8);
  if (!pageCount) return;

  setCropStatus(`${pageCount} ページをデスクトップに保存中...`);
  const pages = [];
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const images = state.cropImages.slice(pageIndex * 8, pageIndex * 8 + 8);
    const dataUrl = await createCropPageDataUrl(pageIndex, images);
    pages.push({
      filename: `crop-page-${pageIndex + 1}.png`,
      dataUrl,
    });
  }

  const saved = await saveCropPagesToDesktop(pages, `業務タスクスクショ-${formatDownloadTimestamp()}`);
  if (saved) {
    setCropStatus(`${pageCount} ページをデスクトップに保存しました: ${saved.directory}`);
    return;
  }

  pages.forEach((page) => {
    triggerBrowserDownload(page.filename, page.dataUrl);
  });
  setCropStatus(`${pageCount} ページをブラウザのダウンロードに保存しました`);
}

function resetPdfState() {
  state.pdfImages = [];
  state.pdfPage = 0;
  els.pdfInput.value = "";
  els.pdfPagesPerImage.value = "8";
  renderPdfPages();
  setPdfStatus("0ページ / 0枚");
}

async function generatePdfPageImages() {
  const file = els.pdfInput.files?.[0];
  if (!file) {
    setPdfStatus("PDFファイルを選択してください");
    return;
  }
  if (!window.pdfjsLib) {
    setPdfStatus("PDF読み込みライブラリを読み込めませんでした");
    return;
  }

  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  state.pdfImages = [];
  state.pdfPage = 0;
  els.generatePdfPages.disabled = true;
  renderPdfPages();

  try {
    const pdfData = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: pdfData }).promise;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      setPdfStatus(`${pageNumber} / ${pdf.numPages} ページを画像化中...`);
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      const localCtx = canvas.getContext("2d");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvasContext: localCtx, viewport }).promise;
      state.pdfImages.push({
        id: crypto.randomUUID(),
        pageNumber,
        dataUrl: canvas.toDataURL("image/png"),
      });
    }
    renderPdfPages();
    setPdfStatus(`${pdf.numPages}ページ / ${Math.ceil(pdf.numPages / getPdfPagesPerImage())}枚`);
  } catch (error) {
    setPdfStatus(error.message || "PDFの画像化に失敗しました");
  } finally {
    els.generatePdfPages.disabled = false;
  }
}

function renderPdfPages() {
  const { pages, pagesPerImage } = getPdfPageGroups();
  els.pdfPageStatus.textContent = `${state.pdfImages.length}ページ / ${pages.length}枚`;
  els.pdfPager.innerHTML = "";
  els.pdfPages.innerHTML = "";

  if (!pages.length) {
    els.pdfPages.innerHTML = '<p class="empty">PDFから作成した画像がここに表示されます。</p>';
    return;
  }

  pages.forEach((_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${index + 1}`;
    button.className = index === state.pdfPage ? "active" : "";
    button.addEventListener("click", () => {
      state.pdfPage = index;
      renderPdfPages();
    });
    els.pdfPager.append(button);
  });

  state.pdfPage = Math.min(state.pdfPage, pages.length - 1);
  const page = pages[state.pdfPage] || pages[0];
  const pageEl = document.createElement("section");
  pageEl.className = "crop-page";
  const startPage = state.pdfPage * pagesPerImage + 1;
  const endPage = startPage + page.length - 1;
  pageEl.innerHTML = `
    <div class="crop-page-header">
      <h3>${state.pdfPage + 1}枚目（${startPage}〜${endPage}ページ）</h3>
      <div class="crop-page-actions">
        <button type="button" data-download-all-pdf-pages>全ページをダウンロード</button>
        <button type="button" data-download-pdf-page="${state.pdfPage}">このページをダウンロード</button>
      </div>
    </div>
    <div class="crop-image-grid"></div>
  `;
  const grid = pageEl.querySelector(".crop-image-grid");
  page.forEach((image) => {
    const item = document.createElement("article");
    item.className = "crop-image-card";
    item.innerHTML = `
      <img src="${image.dataUrl}" alt="PDF ${image.pageNumber}ページ目">
      <div>
        <strong>PDF ${image.pageNumber}ページ</strong>
        <span>まとめ画像素材</span>
      </div>
      <a href="${image.dataUrl}" download="pdf-page-${String(image.pageNumber).padStart(2, "0")}.png">画像保存</a>
    `;
    grid.append(item);
  });
  els.pdfPages.append(pageEl);
}

async function createPdfCombinedPageDataUrl(pageIndex, images) {
  const pageCanvas = document.createElement("canvas");
  const localCtx = pageCanvas.getContext("2d");
  const cellW = 520;
  const cellH = 360;
  const gap = 24;
  const margin = 36;
  const cols = images.length <= 1 ? 1 : images.length <= 4 ? 2 : images.length <= 9 ? 3 : 4;
  const rows = Math.ceil(images.length / cols);
  pageCanvas.width = margin * 2 + cellW * cols + gap * (cols - 1);
  pageCanvas.height = margin * 2 + cellH * rows + gap * (rows - 1);
  localCtx.fillStyle = "#fffdf7";
  localCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

  await Promise.all(
    images.map(
      (image, index) =>
        new Promise((resolve) => {
            const img = new Image();
          img.onload = () => {
            const col = index % cols;
            const row = Math.floor(index / cols);
            const x = margin + col * (cellW + gap);
            const y = margin + row * (cellH + gap);
            drawContainToCanvas(localCtx, img, x, y, cellW, cellH - 34);
            localCtx.fillStyle = "#2b2118";
            localCtx.font = "700 22px system-ui";
            localCtx.fillText(`${pageIndex * getPdfPagesPerImage() + index + 1}. PDF ${image.pageNumber}ページ`, x, y + cellH - 8);
            resolve();
          };
          img.src = image.dataUrl;
        }),
    ),
  );

  return pageCanvas.toDataURL("image/png");
}

async function downloadPdfPage(pageIndex) {
  const pagesPerImage = getPdfPagesPerImage();
  const images = state.pdfImages.slice(pageIndex * pagesPerImage, pageIndex * pagesPerImage + pagesPerImage);
  if (!images.length) return;

  const dataUrl = await createPdfCombinedPageDataUrl(pageIndex, images);
  const filename = `pdf-combined-page-${pageIndex + 1}.png`;
  const saved = await saveCropPagesToDesktop([{ filename, dataUrl }], `PDFまとめ画像-${formatDownloadTimestamp()}`);
  if (saved) {
    setPdfStatus(`保存しました: ${saved.directory}`);
    return;
  }
  triggerBrowserDownload(filename, dataUrl);
  setPdfStatus("ブラウザのダウンロードに保存しました");
}

async function downloadAllPdfPages() {
  const pagesPerImage = getPdfPagesPerImage();
  const pageCount = Math.ceil(state.pdfImages.length / pagesPerImage);
  if (!pageCount) return;

  setPdfStatus(`${pageCount}枚を保存中...`);
  const pages = [];
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const images = state.pdfImages.slice(pageIndex * pagesPerImage, pageIndex * pagesPerImage + pagesPerImage);
    const dataUrl = await createPdfCombinedPageDataUrl(pageIndex, images);
    pages.push({
      filename: `pdf-combined-page-${pageIndex + 1}.png`,
      dataUrl,
    });
  }

  const saved = await saveCropPagesToDesktop(pages, `PDFまとめ画像-${formatDownloadTimestamp()}`);
  if (saved) {
    setPdfStatus(`${pageCount}枚を保存しました: ${saved.directory}`);
    return;
  }
  pages.forEach((page) => triggerBrowserDownload(page.filename, page.dataUrl));
  setPdfStatus(`${pageCount}枚をブラウザのダウンロードに保存しました`);
}

async function captureCurrentScreen() {
  if (!els.captureCurrentScreen) return;
  els.captureCurrentScreen.disabled = true;
  setCropStatus("保存したい記事ページや範囲を選択してください...");
  try {
    const response = await fetch("/api/screen-capture/save", { method: "POST" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || "スクショ保存に失敗しました");
    }
    setCropStatus(`スクショを保存しました: ${result.filePath}`);
  } catch (error) {
    setCropStatus(error.message);
  } finally {
    els.captureCurrentScreen.disabled = false;
  }
}

els.descriptionInput.addEventListener("input", () => {
  renderAssignments();
  drawRecipe();
});
els.tabButtons.forEach((button) => {
  button.addEventListener("click", () => switchTab(button.dataset.tab));
});
els.extractFrames.addEventListener("click", extractFrames);
els.resetBuilder.addEventListener("click", resetBuilderInputs);
els.refreshPreview.addEventListener("click", drawRecipe);
els.downloadPng.addEventListener("click", () => downloadImage("image/png"));
els.downloadJpg.addEventListener("click", () => downloadImage("image/jpeg"));
els.saveCardImage.addEventListener("click", summarizeTaskFlow);
els.saveSummaryCard.addEventListener("click", saveSummarizedTaskFlow);
els.cancelSummaryEdit.addEventListener("click", () => {
  resetTaskFlowForm();
  els.cardGalleryStatus.textContent = "修正をキャンセルしました";
});
els.taskTitleInput.addEventListener("input", markTaskFlowEditDirty);
els.referenceUrlInput.addEventListener("input", markTaskFlowEditDirty);
els.workflowTextInput.addEventListener("input", markTaskFlowEditDirty);
els.cardImageInput.addEventListener("change", markTaskFlowEditDirty);
els.summaryPreview.addEventListener("click", (event) => {
  const button = event.target.closest("[data-reorder-task-image]");
  if (!button) return;
  reorderPendingTaskImages(Number(button.dataset.reorderTaskImage), Number(button.dataset.direction));
});
els.saveExecutionProgress.addEventListener("click", saveExecutionProgress);
els.cardGallery.addEventListener("click", (event) => {
  if (event.target.closest("[data-flow-step-check]")) {
    event.stopPropagation();
    return;
  }

  const zoomImage = event.target.closest("[data-zoom-image]");
  if (zoomImage) {
    openImageZoom(zoomImage);
    return;
  }

  const runTaskButton = event.target.closest("[data-run-task-card]");
  if (runTaskButton) {
    runTaskCard(runTaskButton.dataset.runTaskCard);
    return;
  }

  const toggleTaskDetailButton = event.target.closest("[data-toggle-task-card-detail]");
  if (toggleTaskDetailButton) {
    toggleCompletedTaskDetail(toggleTaskDetailButton);
    return;
  }

  const editTaskButton = event.target.closest("[data-edit-task-card]");
  if (editTaskButton) {
    editCompletedTaskCard(editTaskButton.dataset.editTaskCard);
    return;
  }

  const downloadCardButton = event.target.closest("[data-download-completed-card]");
  if (downloadCardButton) {
    downloadCompletedCard(downloadCardButton.dataset.downloadCompletedCard);
    return;
  }

  const saveLastCookedButton = event.target.closest("[data-save-last-cooked]");
  if (saveLastCookedButton) {
    const dateInput = els.cardGallery.querySelector(
      `[data-last-cooked-input="${saveLastCookedButton.dataset.saveLastCooked}"]`,
    );
    if (dateInput) {
      saveLastCookedDate(saveLastCookedButton.dataset.saveLastCooked, dateInput.value);
    }
    return;
  }

  const toggleBenefitsButton = event.target.closest("[data-toggle-card-benefits]");
  if (toggleBenefitsButton) {
    toggleCardBenefitList(toggleBenefitsButton.dataset.toggleCardBenefits);
    return;
  }

  const editBenefitsButton = event.target.closest("[data-edit-card-benefits]");
  if (editBenefitsButton) {
    setCardBenefitEditorState(editBenefitsButton.dataset.editCardBenefits, true);
    return;
  }

  const saveBenefitsButton = event.target.closest("[data-save-card-benefits]");
  if (saveBenefitsButton) {
    const benefitContainer = els.cardGallery.querySelector(
      `[data-card-benefits="${saveBenefitsButton.dataset.saveCardBenefits}"]`,
    );
    if (benefitContainer) {
      updateCompletedCardBenefits(saveBenefitsButton.dataset.saveCardBenefits, getCheckedValues(benefitContainer));
    }
    return;
  }

  const deleteButton = event.target.closest("[data-delete-card]");
  if (deleteButton) {
    deleteCompletedCard(deleteButton.dataset.deleteCard);
  }
});
els.cardGallery.addEventListener("change", (event) => {
  const stepCheckbox = event.target.closest("[data-flow-step-check]");
  if (stepCheckbox) {
    const step = stepCheckbox.closest(".flow-step");
    if (step) step.classList.toggle("completed", stepCheckbox.checked);
    updateTaskFlowStepCheck(stepCheckbox.dataset.flowStepCheck, stepCheckbox.dataset.stepKey, stepCheckbox.checked);
    return;
  }

  const checkbox = event.target.closest("[data-flow-check]");
  if (!checkbox) return;
  const item = checkbox.closest(".flow-check-item");
  if (item) item.classList.toggle("completed", checkbox.checked);
  updateTaskFlowCheck(checkbox.dataset.flowCheck, checkbox.dataset.checkKey, checkbox.checked);
});
els.cardGallery.addEventListener("input", (event) => {
  const memoInput = event.target.closest("[data-task-memo]");
  if (!memoInput || !memoInput.dataset.taskMemo) return;
  updateTaskMemo(memoInput.dataset.taskMemo, memoInput.value);
});
els.executionContent.addEventListener("change", (event) => {
  const stepCheckbox = event.target.closest("[data-flow-step-check]");
  if (stepCheckbox) {
    const step = stepCheckbox.closest(".flow-step");
    if (step) step.classList.toggle("completed", stepCheckbox.checked);
    updateTaskFlowStepCheck(stepCheckbox.dataset.flowStepCheck, stepCheckbox.dataset.stepKey, stepCheckbox.checked);
    return;
  }

  const checkbox = event.target.closest("[data-flow-check]");
  if (!checkbox) return;
  const item = checkbox.closest(".flow-check-item");
  if (item) item.classList.toggle("completed", checkbox.checked);
  updateTaskFlowCheck(checkbox.dataset.flowCheck, checkbox.dataset.checkKey, checkbox.checked);
});
els.executionContent.addEventListener("input", (event) => {
  const memoInput = event.target.closest("[data-task-memo]");
  if (!memoInput || !memoInput.dataset.taskMemo) return;
  updateTaskMemo(memoInput.dataset.taskMemo, memoInput.value);
});
els.cardGallery.addEventListener("click", (event) => {
  if (event.target.closest("[data-flow-step-check]")) {
    event.stopPropagation();
  }
});
els.executionContent.addEventListener("click", (event) => {
  if (event.target.closest("[data-flow-step-check]")) {
    event.stopPropagation();
    return;
  }
  const image = event.target.closest("[data-zoom-image]");
  if (!image) return;
  openImageZoom(image);
});
els.closeImageZoom.addEventListener("click", closeImageZoom);
els.prevImageZoom.addEventListener("click", (event) => {
  event.stopPropagation();
  moveImageZoom(-1);
});
els.nextImageZoom.addEventListener("click", (event) => {
  event.stopPropagation();
  moveImageZoom(1);
});
els.imageZoomModal.addEventListener("click", (event) => {
  if (event.target === els.imageZoomModal) closeImageZoom();
});
document.addEventListener("keydown", (event) => {
  if (els.imageZoomModal.hidden) return;
  if (event.key === "Escape") closeImageZoom();
  if (event.key === "ArrowLeft") moveImageZoom(-1);
  if (event.key === "ArrowRight") moveImageZoom(1);
});
els.cropVideoInput.addEventListener("change", loadCropVideo);
els.generateCrops.addEventListener("click", generateCropImages);
els.captureCurrentScreen.addEventListener("click", captureCurrentScreen);
els.generatePdfPages.addEventListener("click", generatePdfPageImages);
els.resetPdfPages.addEventListener("click", resetPdfState);
els.pdfPagesPerImage.addEventListener("change", () => {
  const pagesPerImage = getPdfPagesPerImage();
  els.pdfPagesPerImage.value = String(pagesPerImage);
  state.pdfPage = 0;
  renderPdfPages();
});
els.resetCropper.addEventListener("click", () => {
  if (state.cropVideoUrl) URL.revokeObjectURL(state.cropVideoUrl);
  state.cropVideoUrl = "";
  state.cropSelection = null;
  state.cropImages = [];
  state.cropPage = 0;
  els.cropVideoInput.value = "";
  els.cropIntervalInput.value = "4";
  els.cropVideoProbe.removeAttribute("src");
  els.cropVideoProbe.load();
  els.cropPreviewCanvas.getContext("2d").clearRect(0, 0, els.cropPreviewCanvas.width, els.cropPreviewCanvas.height);
  els.cropSelection.hidden = true;
  setCropStatus("動画を選択してください");
  renderCropPages();
});
els.cropPreviewCanvas.addEventListener("pointerdown", (event) => {
  els.cropPreviewCanvas.setPointerCapture(event.pointerId);
  startCropSelection(event);
});
els.cropPreviewCanvas.addEventListener("pointermove", moveCropSelection);
els.cropPreviewCanvas.addEventListener("pointerup", finishCropSelection);
els.cropPreviewCanvas.addEventListener("pointercancel", finishCropSelection);
els.cropPages.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-crop-image]");
  if (deleteButton) {
    deleteCropImage(deleteButton.dataset.deleteCropImage);
    return;
  }

  const allPagesButton = event.target.closest("[data-download-all-crop-pages]");
  if (allPagesButton) {
    downloadAllCropPages();
    return;
  }

  const button = event.target.closest("[data-download-crop-page]");
  if (button) {
    downloadCropPage(Number(button.dataset.downloadCropPage));
  }
});
els.pdfPages.addEventListener("click", (event) => {
  const allPagesButton = event.target.closest("[data-download-all-pdf-pages]");
  if (allPagesButton) {
    downloadAllPdfPages();
    return;
  }

  const button = event.target.closest("[data-download-pdf-page]");
  if (button) {
    downloadPdfPage(Number(button.dataset.downloadPdfPage));
  }
});
els.generatePrompts.addEventListener("click", generatePromptTexts);
els.generateImagePrompt.addEventListener("click", generateImagePromptText);
els.promptTitleInput.addEventListener("input", syncImagePromptTaskTitle);
els.editBenefits.addEventListener("click", toggleBenefitsEditing);
els.resetPrompts.addEventListener("click", resetPromptBuilder);
els.benefitOptions.addEventListener("change", updateSelectedBenefitsDisplay);
els.promptsTab.addEventListener("click", (event) => {
  const copyButton = event.target.closest("[data-copy-target]");
  if (copyButton) {
    copyPromptText(copyButton.dataset.copyTarget);
  }
});
window.addEventListener("resize", renderDropZones);
window.addEventListener("resize", updateCropSelectionElement);

if ("ResizeObserver" in window) {
  const resizeObserver = new ResizeObserver(renderDropZones);
  resizeObserver.observe(els.recipeCanvas);
}

renderFrames();
renderAssignments();
drawRecipe();
loadSavedCards();
renderCropPages();
renderBenefitOptions();
syncImagePromptTaskTitle();
