import type { Allocation, AllocationSlice } from '../services/practice'
const colors = [
  '#176457',
  '#bd7444',
  '#725c9d',
  '#427fa0',
  '#b79838',
  '#a75268',
  '#597754',
  '#787f8e',
  '#557d81',
  '#967254',
]
export function PortfolioAllocation({
  allocation,
}: {
  allocation?: Allocation
}) {
  if (!allocation) return null
  return (
    <section className="section" aria-label="資產配置">
      <h2>資產配置 · 持股市值</h2>
      <p>
        只計算持股，不含現金；產業沿用最新來源分類。圖表為近似比例，精確數字見下表。
      </p>
      {allocation.status === 'ok' ? (
        <div className="allocation-grid">
          <Donut title="個股配置" slices={allocation.by_instrument} />
          <Donut title="產業配置" slices={allocation.by_industry} />
        </div>
      ) : (
        <p className="empty-state">
          {allocation.status === 'empty'
            ? '目前沒有持股可繪製配置。'
            : '部分持股缺少估值，暫不繪製完整配置，避免把未取得資料的股票當作零。'}
        </p>
      )}
    </section>
  )
}
function Donut({
  title,
  slices,
}: {
  title: string
  slices: AllocationSlice[]
}) {
  let offset = 0
  return (
    <figure className="chart-card">
      <figcaption>{title}</figcaption>
      <svg
        viewBox="0 0 220 220"
        className="allocation-donut"
        role="img"
        aria-label={`${title}圓環圖`}
      >
        {slices.map((slice, index) => {
          const value = Number(slice.percent)
          const start = offset
          offset += value
          return (
            <circle
              key={slice.label}
              cx="110"
              cy="110"
              r="78"
              pathLength={100}
              fill="none"
              stroke={colors[index % colors.length]}
              strokeWidth="30"
              strokeDasharray={`${value} ${100 - value}`}
              strokeDashoffset={-start}
              transform="rotate(-90 110 110)"
            >
              <title>
                {slice.label} {slice.percent}%
              </title>
            </circle>
          )
        })}
        <text x="110" y="116" textAnchor="middle">
          持股市值
        </text>
      </svg>
      <div
        className="table-scroll"
        tabIndex={0}
        role="region"
        aria-label={`${title}精確明細`}
      >
        <table className="source-table">
          <thead>
            <tr>
              <th>分類</th>
              <th>市值（元）</th>
              <th>占比（%）</th>
            </tr>
          </thead>
          <tbody>
            {slices.map((slice, index) => (
              <tr key={slice.label}>
                <th>
                  <span style={{ color: colors[index % colors.length] }}>
                    ●{' '}
                  </span>
                  {slice.label}
                </th>
                <td>{slice.value}</td>
                <td>{slice.percent}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {slices.some((slice) => Number(slice.percent) >= 50) && (
        <p className="source-note">
          單一分類占持股市值至少一半，可回顧集中配置是否符合原本計畫；這不是買賣建議。
        </p>
      )}
    </figure>
  )
}
