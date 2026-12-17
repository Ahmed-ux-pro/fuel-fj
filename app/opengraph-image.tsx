import { ImageResponse } from 'next/og'

export const alt = 'Fuel — calories, macros and water calculated for your day'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const RING = 300
const STROKE = 26
const RADIUS = (RING - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const PROGRESS = 0.68

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: '#f3f5f8',
          color: '#1b2430',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', width: 620 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              fontSize: 22,
              letterSpacing: 6,
              color: '#3b4fd8',
              fontWeight: 700,
            }}
          >
            FUEL
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 28,
              fontSize: 76,
              lineHeight: 1.05,
              fontWeight: 700,
              letterSpacing: -2,
            }}
          >
            Your day, calculated.
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 24,
              fontSize: 28,
              lineHeight: 1.4,
              color: '#5b6472',
            }}
          >
            Calories, protein, carbs, fat and water — based on your body, activity and today&apos;s weather.
          </div>
          <div style={{ display: 'flex', gap: 12, marginTop: 40 }}>
            {[
              { label: 'Calories', color: '#3b4fd8' },
              { label: 'Macros', color: '#e08a3c' },
              { label: 'Water', color: '#1b2430' },
            ].map((chip) => (
              <div
                key={chip.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '12px 20px',
                  borderRadius: 999,
                  background: '#ffffff',
                  border: '1px solid #dfe4ec',
                  fontSize: 22,
                  color: '#1b2430',
                }}
              >
                <div style={{ width: 12, height: 12, borderRadius: 999, background: chip.color }} />
                {chip.label}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: RING, height: RING }}>
          <svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`}>
            <circle
              cx={RING / 2}
              cy={RING / 2}
              r={RADIUS}
              fill="none"
              stroke="#e1e6ee"
              strokeWidth={STROKE}
            />
            <circle
              cx={RING / 2}
              cy={RING / 2}
              r={RADIUS}
              fill="none"
              stroke="#3b4fd8"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - PROGRESS)}
              transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
            />
            <circle cx={RING / 2} cy={RING / 2 - RADIUS} r={14} fill="#e08a3c" />
          </svg>
        </div>
      </div>
    ),
    { ...size },
  )
}
