// ===================================================
// ★ 설정 영역 (여기 숫자만 고치면 돼요)
// ===================================================
var CONFETTI_MOVE = 15; // 컨페티가 움직이는 최대 거리(px). 작을수록 미세하게
var RETURN_SPEED = 0.15; // 원래 각도로 돌아오는 속도 (0.01 ~ 0.3)

// 앞에 있는 얼굴부터 적어요 (겹쳤을 때 앞 얼굴이 먼저 반응)
var FACE_NAMES = ["asian", "white", "black"];

// 얼굴별 회전 설정
// start : 처음 각도 / move : 마우스 반응 정도 / max : 최대 추가 회전 각도
var rotateSetting = {
  white: {
    startX: 20,
    startY: -75,
    startZ: 0,
    moveX: 20,
    moveY: 30,
    moveZ: 8,
    maxX: 25,
    maxY: 35,
    maxZ: 10,
  },
  black: {
    startX: -10,
    startY: -110,
    startZ: -15,
    moveX: 25,
    moveY: 35,
    moveZ: 12,
    maxX: 45,
    maxY: 55,
    maxZ: 30,
  },
  asian: {
    startX: -10,
    startY: 100,
    startZ: 25,
    moveX: 20,
    moveY: 30,
    moveZ: 8,
    maxX: 25,
    maxY: 35,
    maxZ: 10,
  },
};

// ===================================================
// 3D 뷰어 공통 속성 (한 번에 모든 모델에 적용)
// ===================================================
$("model-viewer").attr({
  "camera-orbit": "0deg 90deg auto",
  "field-of-view": "30deg",
  "interaction-prompt": "none",
  "disable-zoom": "",
  "disable-pan": "",
  "disable-tap": "",
  "shadow-intensity": "0",
  "environment-image": "neutral",
  exposure: "1", // 색이 어두우면 1.3 정도로 키워 보세요
});

// ===================================================
// 상태를 기억하는 변수들
// ===================================================
var hovered = null; // 마우스가 올라간 얼굴 이름 (없으면 null)
var pressed = null; // 누르고 있는 얼굴 이름 (없으면 null)

var nowAngle = {}; // 지금 마우스 때문에 더해진 각도
var targetAngle = {}; // 목표로 하는 각도
var lastText = {}; // 마지막으로 적용한 각도 (같은 값이면 다시 안 쓰려고)
for (var i = 0; i < FACE_NAMES.length; i++) {
  nowAngle[FACE_NAMES[i]] = { x: 0, y: 0, z: 0 };
  targetAngle[FACE_NAMES[i]] = { x: 0, y: 0, z: 0 };
  lastText[FACE_NAMES[i]] = "";
}

// ===================================================
// 함수 1: 마우스 위치에 있는 얼굴 찾기
// (얼굴 상자는 네모라서 겹치기 때문에, 3D 모델에 실제로 닿았는지 확인해요)
// ===================================================
function findFace(mouseX, mouseY) {
  for (var i = 0; i < FACE_NAMES.length; i++) {
    var name = FACE_NAMES[i];
    var viewer = $(".face-" + name + " model-viewer.show")[0];
    if (viewer && viewer.positionAndNormalFromPoint) {
      if (viewer.positionAndNormalFromPoint(mouseX, mouseY)) {
        return name;
      }
    }
  }
  return null;
}

// ===================================================
// 함수 2: 얼굴 상태(기본/호버/클릭)에 맞는 모델 보여주기
// ===================================================
function updateFaces() {
  for (var i = 0; i < FACE_NAMES.length; i++) {
    var name = FACE_NAMES[i];

    var state = "default";
    if (name === pressed) {
      state = "click"; // 클릭이 가장 우선!
    } else if (name === hovered) {
      state = "hover";
    }

    lastText[name] = ""; // 모델이 바뀌었으니 새 모델에 각도를 다시 적용해요

    $(".face-" + name + " model-viewer").removeClass("show");
    $(".face-" + name + " .model-" + state).addClass("show");
    $(".face-" + name).toggleClass("hovering", state === "hover");
    $(".face-" + name).toggleClass("pressing", state === "click");
  }
}

// ===================================================
// 마우스 움직일 때: 컨페티 + 호버 + 회전
// ===================================================
$(".viewport").on("pointermove", function (e) {
  var box = this.getBoundingClientRect();

  // 1) 컨페티: 가운데 기준 -1 ~ 1 사이 값 (마우스 반대 방향으로 이동)
  var cx = ((e.clientX - box.left) / box.width - 0.5) * 2;
  var cy = ((e.clientY - box.top) / box.height - 0.5) * 2;
  $(".confetti").css(
    "transform",
    "translate(" + -cx * CONFETTI_MOVE + "px, " + -cy * CONFETTI_MOVE + "px)",
  );

  // 2) 호버: 어느 얼굴 위에 있는지 확인 (누르는 동안에는 그대로 유지)
  if (pressed === null) {
    var found = findFace(e.clientX, e.clientY);
    if (found !== hovered) {
      hovered = found;
      updateFaces();
    }
  }

  // 3) 회전 목표값 계산 (호버 중인 얼굴만 반응, 나머지는 0으로 복귀)
  for (var i = 0; i < FACE_NAMES.length; i++) {
    var name = FACE_NAMES[i];
    var t = targetAngle[name];

    if (name === hovered) {
      var s = rotateSetting[name];
      var faceBox = $(".face-" + name)[0].getBoundingClientRect();
      var nx =
        (e.clientX - (faceBox.left + faceBox.width / 2)) / (faceBox.width / 2);
      var ny =
        (e.clientY - (faceBox.top + faceBox.height / 2)) / (faceBox.height / 2);
      nx = Math.max(-1, Math.min(1, nx)); // -1 ~ 1 사이로 제한
      ny = Math.max(-1, Math.min(1, ny));

      t.x = Math.max(-s.maxX, Math.min(s.maxX, ny * s.moveX));
      t.y = Math.max(-s.maxY, Math.min(s.maxY, nx * s.moveY));
      t.z = Math.max(-s.maxZ, Math.min(s.maxZ, nx * s.moveZ));
    } else {
      t.x = 0;
      t.y = 0;
      t.z = 0;
    }
  }
});

// 마우스가 포스터 밖으로 나가면 전부 원래대로
$(".viewport").on("pointerleave", function () {
  if (pressed === null) {
    hovered = null;
    updateFaces();
  }
  $(".confetti").css("transform", "translate(0px, 0px)");
  for (var i = 0; i < FACE_NAMES.length; i++) {
    var t = targetAngle[FACE_NAMES[i]];
    t.x = 0;
    t.y = 0;
    t.z = 0;
  }
});

// ===================================================
// 얼굴을 누르는 동안: 클릭 에셋 + 확대 + 타이틀 진동
// ===================================================
$(".viewport").on("pointerdown", function (e) {
  var found = findFace(e.clientX, e.clientY);
  if (found === null) return; // 빈 공간을 누르면 아무 일도 안 일어나요

  hovered = found;
  pressed = found;
  $(".viewport").addClass("click-" + found); // 확대 + 주변 얼굴 밀림 (CSS)
  $(".layout-wrap").addClass("shake"); // 타이틀 진동 시작 (CSS)
  updateFaces();
});

// 버튼을 놓거나, 터치가 취소되거나, 브라우저 포커스를 잃으면 원래대로
function release() {
  if (pressed === null) return; // 누르고 있지 않았다면 할 일 없음
  pressed = null;
  hovered = null; // 다음 마우스 움직임에서 호버를 다시 계산해요
  $(".viewport").removeClass("click-white click-black click-asian");
  $(".layout-wrap").removeClass("shake");
  updateFaces();
}
$(document).on("pointerup pointercancel", release);
$(window).on("blur", release);

// ===================================================
// 0.016초마다 얼굴 각도를 부드럽게 갱신
// 최종 각도 = 처음 각도 + 마우스로 더해진 각도
// ===================================================
setInterval(function () {
  for (var i = 0; i < FACE_NAMES.length; i++) {
    var name = FACE_NAMES[i];
    var now = nowAngle[name];
    var target = targetAngle[name];
    var s = rotateSetting[name];

    // 목표값을 향해 조금씩 다가가요
    now.x += (target.x - now.x) * RETURN_SPEED;
    now.y += (target.y - now.y) * RETURN_SPEED;
    now.z += (target.z - now.z) * RETURN_SPEED;

    // 3D 뷰어는 "z x y" 순서로 받아요
    var text =
      (s.startZ + now.z).toFixed(2) +
      "deg " +
      (s.startX + now.x).toFixed(2) +
      "deg " +
      (s.startY + now.y).toFixed(2) +
      "deg";

    // 각도가 바뀌었을 때만, 지금 보이는(show) 모델에만 적용해요
    if (lastText[name] !== text) {
      lastText[name] = text;
      $(".face-" + name + " model-viewer.show").attr("orientation", text);
    }
  }
}, 16);
