/* =====================================================
   ★ 여기 값들만 고치면 돼요 (설정 영역) ★
   ===================================================== */

// 타이틀 진동: 이미지가 바뀌는 간격 (밀리초). 숫자가 작을수록 빨라요
const SHAKE_SPEED = 60;

// 컨페티 패럴랙스
const CONFETTI_SENSITIVITY_X = 0.8; // 좌우 이동량 (작을수록 미세하게)
const CONFETTI_SENSITIVITY_Y = 0.8; // 상하 이동량
const CONFETTI_DIRECTION = -1; // -1 = 마우스 반대 방향, 1 = 같은 방향
const CONFETTI_SPEED = 0.06; // 따라가는 부드러움 (0.01 ~ 0.2)

// 얼굴 회전이 원래 각도로 돌아오는 속도 (0.01 ~ 0.3, 클수록 빨라요)
const RETURN_SPEED = 0.08;
// 호버했을 때 바들바들 떨리는 정도
const TREMBLE_ROTATE = 0.8; // 각도가 흔들리는 크기 (도). 클수록 세게 떨려요
const TREMBLE_MOVE = 0.06; // 위치가 흔들리는 크기 (포스터 가로 기준 %)
const TREMBLE_INTERVAL = 40; // 떨림이 바뀌는 간격 (밀리초). 작을수록 빠르게 떨려요

// 클릭했을 때
const CLICK_SCALE = 1.5; // 확대 비율
const PUSH_DISTANCE = 2; // 주변 얼굴이 밀려나는 거리 (아주 살짝)

// 얼굴 3개 설정
// x, y     : 얼굴 중심 위치 (포스터 기준 %)
// width    : 얼굴 상자 크기 (포스터 가로 기준 %)
// zIndex   : 겹칠 때 앞뒤 순서 (클릭하면 자동으로 맨 앞)
// startRotate   : 처음 회전 각도 (도)
// mouseRotate   : 마우스에 반응하는 정도 (도). 부호를 바꾸면 반대 방향으로 돌아요
// maxRotate     : 마우스로 추가 회전할 수 있는 최대 각도 (도)
const FACES = [
  {
    name: "white",
    files: {
      default: "assets/white-default.glb",
      hover: "assets/white-hover.glb",
      click: "assets/white-click.glb",
    },
    x: 37,
    y: 42,
    width: 37,
    zIndex: 12,
    hoverShift: { x: 1.5, y: 0 },
    startRotate: { x: 20, y: -75, z: 0 },
    mouseRotate: { x: 30, y: 30, z: 8 },
    maxRotate: { x: 40, y: 35, z: 10 },
  },
  {
    name: "black",
    files: {
      default: "assets/black-default.glb",
      hover: "assets/black-hover.glb",
      click: "assets/black-click.glb",
    },
    x: 63,
    y: 35,
    width: 30,
    zIndex: 11,
    startRotate: { x: -10, y: -110, z: -15 },
    mouseRotate: { x: 20, y: 30, z: 8 },
    maxRotate: { x: 25, y: 35, z: 10 },
  },
  {
    name: "asian",
    files: {
      default: "assets/asian-default.glb",
      hover: "assets/asian-hover.glb",
      click: "assets/asian-click.glb",
    },
    x: 50,
    y: 71,
    width: 26,
    zIndex: 13,
    startRotate: { x: -10, y: 100, z: 25 },
    mouseRotate: { x: 20, y: 30, z: 8 },
    maxRotate: { x: 25, y: 35, z: 10 },
  },
];

/* =====================================================
   여기서부터는 동작 코드예요 (웬만하면 안 고쳐도 돼요)
   ===================================================== */

const poster = document.querySelector(".poster");
const layoutImages = document.querySelectorAll(".layout-img");
const confetti = document.querySelector(".confetti");
const facesLayer = document.querySelector(".faces-layer");

/* ---------- 1. 얼굴 만들기 ---------- */
// 얼굴마다 기본/호버/클릭 3D 모델을 겹쳐서 만들어 둬요.
// (미리 다 불러와 두면 교체할 때 깜빡이지 않아요)
const faces = FACES.map(function (config) {
  const el = document.createElement("div");
  el.className = "face";
  el.style.left = config.x + "%";
  el.style.top = config.y + "%";
  el.style.width = config.width + "%";
  el.style.zIndex = config.zIndex;

  const viewers = {};
  ["default", "hover", "click"].forEach(function (state) {
    const viewer = document.createElement("model-viewer");
    viewer.className = "face-model";
    viewer.setAttribute("src", config.files[state]);
    viewer.setAttribute("camera-orbit", "0deg 90deg auto");
    viewer.setAttribute("field-of-view", "30deg");
    viewer.setAttribute("interaction-prompt", "none");
    viewer.setAttribute("disable-zoom", "");
    viewer.setAttribute("disable-pan", "");
    viewer.setAttribute("disable-tap", "");
    viewer.setAttribute("shadow-intensity", "0");
    viewer.setAttribute("environment-image", "neutral");
    viewer.setAttribute("loading", "eager");
    el.appendChild(viewer);
    viewers[state] = viewer;
  });
  viewers.default.classList.add("is-visible");

  facesLayer.appendChild(el);

  return {
    config: config,
    el: el,
    viewers: viewers,
    shown: "default", // 지금 보이는 상태
    extra: { x: 0, y: 0, z: 0 }, // 마우스 때문에 더해진 회전값 (현재)
    extraTarget: { x: 0, y: 0, z: 0 }, // 마우스 때문에 더해질 회전값 (목표)
  };
});

let hoveredFace = null; // 마우스가 올라가 있는 얼굴
let selectedFace = null; // 클릭으로 선택된 얼굴

/* ---------- 2. 마우스가 어느 얼굴 위에 있는지 찾기 ---------- */
// 얼굴 상자는 네모라서 서로 겹쳐요. 그래서 3D 모델에 실제로 닿았는지 확인해요.
function findFaceAt(x, y) {
  const sorted = faces.slice().sort(function (a, b) {
    return Number(b.el.style.zIndex) - Number(a.el.style.zIndex);
  });
  for (const face of sorted) {
    const viewer = face.viewers[face.shown];
    if (
      viewer.positionAndNormalFromPoint &&
      viewer.positionAndNormalFromPoint(x, y)
    ) {
      return face;
    }
  }
  return null;
}

/* ---------- 3. 얼굴 상태(기본/호버/클릭) 바꾸기 ---------- */
function updateFaceStates() {
  faces.forEach(function (face) {
    let wanted = "default";
    if (face === selectedFace) {
      wanted = "click"; // 클릭 상태가 가장 우선!
    } else if (face === hoveredFace) {
      wanted = "hover";
    }
    if (wanted !== face.shown) {
      face.viewers[face.shown].classList.remove("is-visible");
      face.viewers[wanted].classList.add("is-visible");
      face.shown = wanted;
      lastOrientation.set(face, ""); // 새 모델에도 회전값 다시 적용
    }
  });
}

/* ---------- 4. 클릭: 확대 + 주변 얼굴 밀어내기 ---------- */
function selectFace(face) {
  selectedFace = face;

  faces.forEach(function (f) {
    if (face === null) {
      // 선택 해제: 원래 위치, 크기, 순서로 복귀
      f.el.style.setProperty("--dx", 0);
      f.el.style.setProperty("--dy", 0);
      f.el.style.setProperty("--scale", 1);
      f.el.style.zIndex = f.config.zIndex;
    } else if (f === face) {
      // 클릭한 얼굴: 확대하고 맨 앞으로
      f.el.style.setProperty("--dx", 0);
      f.el.style.setProperty("--dy", 0);
      f.el.style.setProperty("--scale", CLICK_SCALE);
      f.el.style.zIndex = 30;
    } else {
      // 나머지 얼굴: 클릭한 얼굴에서 멀어지는 방향으로 밀기
      // (y는 포스터 높이 기준 %라서 가로 기준으로 환산해요)
      const ratio = 2896 / 6400;
      let dirX = f.config.x - face.config.x;
      let dirY = (f.config.y - face.config.y) * ratio;
      const length = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
      f.el.style.setProperty("--dx", (dirX / length) * PUSH_DISTANCE);
      f.el.style.setProperty("--dy", (dirY / length) * PUSH_DISTANCE);
      f.el.style.setProperty("--scale", 1);
      f.el.style.zIndex = f.config.zIndex;
    }
  });

  updateFaceStates();
}

// 마우스 버튼을 "누르는 순간"
// 얼굴 위에서 눌렀을 때만 반응해요. 빈 공간에서는 아무 일도 없어요.
poster.addEventListener("pointerdown", function (e) {
  const pressed = findFaceAt(e.clientX, e.clientY);
  if (pressed === null) return; // 빈 공간이면 여기서 끝

  selectFace(pressed); // 그 얼굴이 클릭 에셋으로 바뀌고, 확대, 주변 얼굴 밀림
  startShake(); // 타이틀 진동 시작
});

/* ---------- 5. 마우스 움직임: 호버, 얼굴 회전, 컨페티 ---------- */
const confettiPos = { x: 0, y: 0 }; // 컨페티 현재 이동량
const confettiTarget = { x: 0, y: 0 }; // 컨페티 목표 이동량

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

poster.addEventListener("pointermove", function (e) {
  // 컨페티: 포스터 중심 기준으로 -1 ~ 1 사이 값
  const rect = poster.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
  const my = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  confettiTarget.x = mx * CONFETTI_SENSITIVITY_X * CONFETTI_DIRECTION;
  confettiTarget.y = my * CONFETTI_SENSITIVITY_Y * CONFETTI_DIRECTION;

  // 호버 얼굴 찾기
  hoveredFace = findFaceAt(e.clientX, e.clientY);
  updateFaceStates();

  // 얼굴 회전 목표값 계산 (호버 중인 얼굴만 반응, 나머지는 0으로 복귀)
  faces.forEach(function (face) {
    if (face === hoveredFace) {
      const faceRect = face.el.getBoundingClientRect();
      const nx = clamp(
        (e.clientX - (faceRect.left + faceRect.width / 2)) /
          (faceRect.width / 2),
        -1,
        1,
      );
      const ny = clamp(
        (e.clientY - (faceRect.top + faceRect.height / 2)) /
          (faceRect.height / 2),
        -1,
        1,
      );
      const rot = face.config.mouseRotate;
      const max = face.config.maxRotate;
      face.extraTarget.x = clamp(ny * rot.x, -max.x, max.x);
      face.extraTarget.y = clamp(nx * rot.y, -max.y, max.y);
      face.extraTarget.z = clamp(nx * rot.z, -max.z, max.z);
    } else {
      face.extraTarget.x = 0;
      face.extraTarget.y = 0;
      face.extraTarget.z = 0;
    }
  });
});

// 마우스가 포스터 밖으로 나가면 전부 원래대로
poster.addEventListener("pointerleave", function () {
  hoveredFace = null;
  updateFaceStates();
  confettiTarget.x = 0;
  confettiTarget.y = 0;
  faces.forEach(function (face) {
    face.extraTarget.x = 0;
    face.extraTarget.y = 0;
    face.extraTarget.z = 0;
  });
});

/* ---------- 6. 매 프레임 부드럽게 움직이기 ---------- */
const lastOrientation = new Map(); // 같은 값을 계속 다시 적용하지 않기 위한 기록

function animate() {
  // 컨페티
  confettiPos.x += (confettiTarget.x - confettiPos.x) * CONFETTI_SPEED;
  confettiPos.y += (confettiTarget.y - confettiPos.y) * CONFETTI_SPEED;
  confetti.style.transform =
    "translate(" + confettiPos.x + "%, " + confettiPos.y + "%)";

  // 얼굴 회전 = 처음 각도 + 마우스로 더해진 각도 + 떨림
  const now = performance.now();

  faces.forEach(function (face) {
    face.extra.x += (face.extraTarget.x - face.extra.x) * RETURN_SPEED;
    face.extra.y += (face.extraTarget.y - face.extra.y) * RETURN_SPEED;
    face.extra.z += (face.extraTarget.z - face.extra.z) * RETURN_SPEED;

    // 떨림 값 (처음 한 번만 만들어 둬요)
    if (!face.tremble) {
      face.tremble = { rx: 0, ry: 0, rz: 0, mx: 0, my: 0, time: 0 };
    }
    const t = face.tremble;

    if (face.shown === "hover") {
      // 호버 중일 때만, 정해진 간격마다 새 떨림 값을 뽑아요
      if (now - t.time > TREMBLE_INTERVAL) {
        t.time = now;
        t.rx = (Math.random() * 2 - 1) * TREMBLE_ROTATE;
        t.ry = (Math.random() * 2 - 1) * TREMBLE_ROTATE;
        t.rz = (Math.random() * 2 - 1) * TREMBLE_ROTATE;
        t.mx = (Math.random() * 2 - 1) * TREMBLE_MOVE;
        t.my = (Math.random() * 2 - 1) * TREMBLE_MOVE;
      }
    } else {
      // 호버가 아니면 떨림 없음
      t.rx = 0;
      t.ry = 0;
      t.rz = 0;
      t.mx = 0;
      t.my = 0;
    }

    // 위치 떨림
    // 호버일 때 위치 보정 (hoverShift를 적은 얼굴만 적용돼요)
    let shiftX = 0;
    let shiftY = 0;
    if (face.shown === "hover" && face.config.hoverShift) {
      shiftX = face.config.hoverShift.x;
      shiftY = face.config.hoverShift.y;
    }
    face.el.style.translate = t.mx + shiftX + "cqw " + (t.my + shiftY) + "cqw";

    const start = face.config.startRotate;
    const text =
      (start.z + face.extra.z + t.rz).toFixed(2) +
      "deg " +
      (start.x + face.extra.x + t.rx).toFixed(2) +
      "deg " +
      (start.y + face.extra.y + t.ry).toFixed(2) +
      "deg";

    if (lastOrientation.get(face) !== text) {
      face.viewers[face.shown].orientation = text;
      lastOrientation.set(face, text);
    }
  });

  requestAnimationFrame(animate);
}
animate();

/* ---------- 7. 타이틀 진동 (누르고 있는 동안) ---------- */
let shakeTimer = null;
let shakeIndex = 0;

// n번째 레이아웃만 보이게 (0 = 기본, 1~3 = 진동)
function showLayout(n) {
  layoutImages.forEach(function (img, i) {
    img.classList.toggle("is-visible", i === n);
  });
}

function startShake() {
  if (shakeTimer !== null) return;
  shakeIndex = 1;
  showLayout(shakeIndex);
  shakeTimer = setInterval(function () {
    shakeIndex = (shakeIndex % 3) + 1; // 1 → 2 → 3 → 1 ...
    showLayout(shakeIndex);
  }, SHAKE_SPEED);
}

function stopShake() {
  if (shakeTimer !== null) {
    clearInterval(shakeTimer);
    shakeTimer = null;
  }
  showLayout(0); // 기본 레이아웃으로 복귀
}

// 마우스 버튼을 "놓는 순간"
// 진동을 멈추고, 얼굴도 기본 상태(기본 에셋, 원래 위치, 원래 크기)로 되돌려요.
function releasePress() {
  stopShake();
  if (selectedFace !== null) {
    selectFace(null);
  }
}

window.addEventListener("pointerup", releasePress); // 버튼을 놓을 때
window.addEventListener("pointercancel", releasePress); // 터치가 취소될 때
window.addEventListener("blur", releasePress); // 브라우저 포커스를 잃을 때
document.addEventListener("visibilitychange", releasePress); // 탭을 전환할 때
