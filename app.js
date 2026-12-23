import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

// ==========================================
// 1. 설정값 입력 (본인의 키와 설정으로 교체)
// ==========================================

// 공공데이터포털 '일반 인증키 (Encoding)' 입력
const TOUR_API_KEY = "e7ddc6a542f3e700a0320693d24452e0d7628774c031b06cbfe4174e51331708";

// Firebase 콘솔에서 복사한 firebaseConfig 객체 입력
const firebaseConfig = {
  apiKey: "AIzaSyCDuirUSkEVl26eSvrILt-DGjs_hHajIOg",
  authDomain: "myproject-21f0b.firebaseapp.com",
  databaseURL: "https://myproject-21f0b-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "myproject-21f0b",
  storageBucket: "myproject-21f0b.firebasestorage.app",
  messagingSenderId: "1009550754218",
  appId: "1:1009550754218:web:14d74bee07e0371eff6bd3"
};

// Firebase 및 Firestore 초기화
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// 선택된 지역을 저장/업데이트할 Firestore 문서 참조 (항상 동일 문서에 덮어쓰기)
const REGION_DOC_REF = doc(db, "userActivity", "lastSelectedRegion");

// DOM 요소 참조
const areaSelect = document.getElementById("area-select");
const statusMessage = document.getElementById("status-message");
const resultSection = document.getElementById("result-section");
const resultTitle = document.getElementById("result-title");
const resultCount = document.getElementById("result-count");
const tourList = document.getElementById("tour-list");

// ==========================================
// 2. 공공데이터포털 TourAPI 호출 함수
// ==========================================
async function fetchTourList(areaCode) {
  // arrange=Q : 수정일순 정렬 (대표이미지가 반드시 있는 데이터만 반환)
  const baseUrl = "https://apis.data.go.kr/B551011/KorService2/areaBasedList2";
  const url = `${baseUrl}?serviceKey=${TOUR_API_KEY}&numOfRows=12&pageNo=1&MobileOS=ETC&MobileApp=TourWebApp&_type=json&arrange=Q&areaCode=${areaCode}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`API 요청 실패 (HTTP ${response.status})`);
  }

  const data = await response.json();
  const items = data?.response?.body?.items?.item;

  if (!items) return [];
  // 결과가 1건일 때 객체로 반환되는 경우를 대비해 배열로 정규화
  return Array.isArray(items) ? items : [items];
}

// ==========================================
// 3. 화면 시각화(목록 뷰 렌더링) 함수
// ==========================================
function renderTourList(areaName, items) {
  tourList.innerHTML = "";

  if (items.length === 0) {
    resultTitle.textContent = `${areaName} 관광정보`;
    resultCount.textContent = "0건";
    tourList.innerHTML = `<p>표시할 관광정보가 없습니다.</p>`;
    resultSection.classList.remove("hidden");
    return;
  }

  resultTitle.textContent = `${areaName} 추천 관광정보`;
  resultCount.textContent = `${items.length}건`;

  const fragment = document.createDocumentFragment();

  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "card";

    // GitHub Pages(HTTPS) 환경에서 혼합 콘텐츠 경고를 막기 위해 http -> https 변환
    const rawImg = item.firstimage || item.firstimage2 || "";
    const imgUrl = rawImg.replace(/^http:\/\//i, "https://");

    card.innerHTML = `
      <div class="card-img-wrapper">
        <img
          class="card-img"
          src="${imgUrl}"
          alt="${item.title || "관광지 이미지"}"
          loading="lazy"
          onerror="this.src='https://placehold.co/400x250?text=No+Image'"
        />
      </div>
      <div class="card-body">
        <h3 class="card-title">${item.title || "제목 없음"}</h3>
        <p class="card-addr">${item.addr1 || "주소 정보 없음"}</p>
      </div>
    `;
    fragment.appendChild(card);
  });

  tourList.appendChild(fragment);
  resultSection.classList.remove("hidden");
}

// ==========================================
// 4. Firebase 저장(업데이트) 및 조회 함수
// ==========================================
async function saveSelectedRegion(areaCode, areaName) {
  await setDoc(REGION_DOC_REF, {
    areaCode,
    areaName,
    updatedAt: serverTimestamp()
  });
}

async function loadSavedRegion() {
  const docSnap = await getDoc(REGION_DOC_REF);
  return docSnap.exists() ? docSnap.data() : null;
}

// ==========================================
// 5. 통합 실행 로직 및 이벤트 리스너
// ==========================================
async function loadAndDisplayTourData(areaCode, areaName) {
  try {
    statusMessage.textContent = `${areaName} 관광정보를 불러오는 중...`;
    const items = await fetchTourList(areaCode);
    renderTourList(areaName, items);
    statusMessage.textContent = `${areaName} 조회 완료`;
  } catch (error) {
    console.error("데이터 로드 오류:", error);
    statusMessage.textContent = "관광정보를 불러오는 중 오류가 발생했습니다.";
  }
}

// 사용자가 지역을 선택할 때마다 실행
areaSelect.addEventListener("change", async (event) => {
  const areaCode = event.target.value;

  // 기본 옵션("-- 지역을 선택하세요 --")을 선택한 경우 목록 숨김
  if (!areaCode) {
    resultSection.classList.add("hidden");
    statusMessage.textContent = "";
    return;
  }

  const areaName = event.target.options[event.target.selectedIndex].text;

  // 1) 공공데이터 조회 및 화면 표시
  await loadAndDisplayTourData(areaCode, areaName);

  // 2) 선택 지역 정보를 Firebase에 저장/업데이트
  try {
    await saveSelectedRegion(areaCode, areaName);
    statusMessage.textContent = `${areaName} 조회 완료 (Firebase 저장됨)`;
  } catch (error) {
    console.error("Firebase 저장 오류:", error);
    statusMessage.textContent = "화면 표시는 완료했으나 Firebase 저장에 실패했습니다.";
  }
});

// 초기 페이지 로딩 시 Firebase에 저장된 지역 정보 확인
window.addEventListener("DOMContentLoaded", async () => {
  try {
    statusMessage.textContent = "저장된 지역 정보를 확인하는 중...";
    const saved = await loadSavedRegion();

    if (saved && saved.areaCode) {
      // 저장된 정보가 있으면 드롭다운 동기화 후 목록 뷰 표출
      areaSelect.value = saved.areaCode;
      await loadAndDisplayTourData(saved.areaCode, saved.areaName);
    } else {
      // 저장된 정보가 없으면 목록 뷰 숨김 유지
      resultSection.classList.add("hidden");
      statusMessage.textContent = "저장된 지역 정보가 없습니다. 지역을 선택해 주세요.";
    }
  } catch (error) {
    console.error("초기 로드 오류:", error);
    resultSection.classList.add("hidden");
    statusMessage.textContent = "Firebase 연결 상태를 확인해 주세요.";
  }
});