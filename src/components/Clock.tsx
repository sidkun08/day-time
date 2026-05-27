import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  StyleSheet,
  useColorScheme,
  View
} from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';

// ─── Types ────────────────────────────────────────────────────────────────────

interface TimeState {
  hours: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
}

interface HandAngles {
  hour: number;
  minute: number;
  second: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const SIZE = Math.min(Dimensions.get('window').width * 0.75, 280);
const CX = SIZE / 2;
const CY = SIZE / 2;
const R  = SIZE / 2;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const pad = (n: number): string => String(n).padStart(2, '0');

const getAngles = ({ hours, minutes, seconds, milliseconds }: TimeState): HandAngles => {
  const smoothS = seconds + milliseconds / 1000;
  const smoothM = minutes + smoothS / 60;
  const smoothH = (hours % 12) + smoothM / 60;
  return {
    second: (smoothS / 60) * 360 - 90,
    minute: (smoothM / 60) * 360 - 90,
    hour:   (smoothH / 12) * 360 - 90,
  };
};

const polarToCartesian = (angleDeg: number, radius: number) => ({
  x: CX + radius * Math.cos((angleDeg * Math.PI) / 180),
  y: CY + radius * Math.sin((angleDeg * Math.PI) / 180),
});

// ─── Sub-components ───────────────────────────────────────────────────────────

const TickMarks: React.FC<{ isDark: boolean }> = ({ isDark }) => (
  <>
    {Array.from({ length: 60 }, (_, i) => {
      const angle = (i / 60) * 360 - 90;
      const isMajor = i % 5 === 0;
      const r1 = isMajor ? R * 0.80 : R * 0.84;
      const r2 = R * 0.90;
      const p1 = polarToCartesian(angle, r1);
      const p2 = polarToCartesian(angle, r2);
      return (
        <Line
          key={i}
          x1={p1.x} y1={p1.y}
          x2={p2.x} y2={p2.y}
          stroke={isMajor
            ? (isDark ? '#a8a69e' : '#555450')
            : (isDark ? '#484642' : '#c8c6be')}
          strokeWidth={isMajor ? 2 : 1}
          strokeLinecap="round"
        />
      );
    })}
  </>
);

const HourNumerals: React.FC<{ isDark: boolean }> = ({ isDark }) => (
  <>
    {Array.from({ length: 12 }, (_, i) => {
      const n = i + 1;
      const angle = (n / 12) * 360 - 90;
      const pos = polarToCartesian(angle, R * 0.67);
      return (
        <SvgText
          key={n}
          x={pos.x}
          y={pos.y}
          textAnchor="middle"
          alignmentBaseline="central"
          fontSize={SIZE * 0.05}
          fontWeight="500"
          fill={isDark ? '#666460' : '#888780'}
        >
          {n}
        </SvgText>
      );
    })}
  </>
);

interface HandProps {
  angleDeg: number;
  length: number;
  width: number;
  color: string;
  tailLength?: number;
}

const Hand: React.FC<HandProps> = ({ angleDeg, length, width, color, tailLength = 0 }) => {
  const tip  = polarToCartesian(angleDeg, length);
  const tail = polarToCartesian(angleDeg + 180, tailLength);
  return (
    <Line
      x1={tail.x} y1={tail.y}
      x2={tip.x}  y2={tip.y}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
    />
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

export function Clock() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';

  const [timeState, setTimeState] = useState<TimeState>(() => {
    const now = new Date();
    return {
      hours:        now.getHours(),
      minutes:      now.getMinutes(),
      seconds:      now.getSeconds(),
      milliseconds: now.getMilliseconds(),
    };
  });

  const [dateInfo, setDateInfo] = useState(() => {
    const now = new Date();
    return {
      day:   DAYS[now.getDay()],
      month: MONTHS[now.getMonth()],
      date:  now.getDate(),
      year:  now.getFullYear(),
    };
  });

  useEffect(() => {
    const id = setInterval(() => {
      const now = new Date();
      setTimeState({
        hours:        now.getHours(),
        minutes:      now.getMinutes(),
        seconds:      now.getSeconds(),
        milliseconds: now.getMilliseconds(),
      });
      setDateInfo({
        day:   DAYS[now.getDay()],
        month: MONTHS[now.getMonth()],
        date:  now.getDate(),
        year:  now.getFullYear(),
      });
    }, 50);
    return () => clearInterval(id);
  }, []);

  const angles = getAngles(timeState);
  const { hours, minutes, seconds } = timeState;
  const h12  = hours % 12 || 12;
  const ampm = hours >= 12 ? 'PM' : 'AM';

  const colors = {
    bg:        isDark ? '#000000' : '#000000',
    faceBg:    isDark ? '#000000' : '#000000',
    faceBorder:isDark ? '#3a3a36' : '#d1cfc8',
    handMain:  isDark ? '#f0ede4' : '#1a1a18',
    handSec:   '#D85A30',
    dot:       isDark ? '#f0ede4' : '#1a1a18',
    digital:   isDark ? '#f0ede4' : '#1a1a18',
    sub:       '#888780',
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>

      {/* ── Analog Face ── */}
      <View style={[styles.faceWrapper, {
        width: SIZE, height: SIZE,
        backgroundColor: colors.faceBg,
        borderColor: colors.faceBorder,
      }]}>
        <Svg width={SIZE} height={SIZE}>
          <TickMarks isDark={isDark} />
          <HourNumerals isDark={isDark} />

          {/* Hour hand */}
          <Hand
            angleDeg={angles.hour}
            length={R * 0.50}
            width={5}
            color={colors.handMain}
            tailLength={R * 0.08}
          />

          {/* Minute hand */}
          <Hand
            angleDeg={angles.minute}
            length={R * 0.70}
            width={3}
            color={colors.handMain}
            tailLength={R * 0.10}
          />

          {/* Second hand */}
          <Hand
            angleDeg={angles.second}
            length={R * 0.78}
            width={2}
            color={colors.handSec}
            tailLength={R * 0.18}
          />

          {/* Center dot */}
          <Circle cx={CX} cy={CY} r={5} fill={colors.dot} />
          <Circle cx={CX} cy={CY} r={2} fill={colors.handSec} />
        </Svg>
      </View>

    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 36,
    borderRadius: 24,
    gap: 24,
  },
  faceWrapper: {
    borderRadius: 999,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitalWrapper: {
    alignItems: 'center',
    gap: 4,
  },
  timeText: {
    fontFamily: 'Courier New',
    fontSize: 44,
    letterSpacing: 2,
    fontWeight: '400',
  },
  ampm: {
    fontSize: 20,
    letterSpacing: 1,
  },
  dateText: {
    fontFamily: 'Courier New',
    fontSize: 13,
    letterSpacing: 1,
  },
});

export default Clock;
