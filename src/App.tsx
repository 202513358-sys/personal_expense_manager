const labels = ['이번 달 수입', '이번 달 지출', '이번 달 잔액', '남은 예산']
export default function App() {
  return <main><header><p>개인 가계부</p><h1>한눈가계부</h1><p>수입과 지출을 기록하고 월 예산을 확인하세요.</p></header>
  <section><h2>월별 요약</h2><dl>{labels.map(label => <div key={label}><dt>{label}</dt><dd>—</dd></div>)}</dl></section>
  <section><h2>거래 내역</h2><p>아직 거래 데이터가 연결되지 않았습니다.</p></section></main>
}
