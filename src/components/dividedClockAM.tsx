import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  StyleSheet,
  useColorScheme,
  View
} from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import type { ScheduleBlock } from '@/lib/types';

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

const getSize = () => {
  if (typeof window === 'undefined') return 280;
  return Math.min(Dimensions.get('window').width * 0.75, 280);
};

const SIZE = getSize();
const CX = SIZE / 2;
const CY = SIZE / 2;
const R  = SIZE / 2;

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

const BLOCK_COLORS: Record<string, string> = {
  work: '#3B82F6',
  meal: '#22C55E',
  break: '#F59E0B',
  sleep: '#64748B',
  free: '#94A3B8',
};

const RING_AM = R * 0.94;
const RING_PM = R * 0.82;

function arcPath(radius: number, startMin: number, endMin: number): string {
  const startAngle = (startMin / 720) * 360 - 90;
  const sweep = ((endMin - startMin) / 720) * 360;
  const endAngle = startAngle + sweep;
  const start = polarToCartesian(startAngle, radius);
  const end = polarToCartesian(endAngle, radius);
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

const ScheduleRing: React.FC<{ blocks?: ScheduleBlock[] }> = ({ blocks }) => {
  if (!blocks || blocks.length === 0) return null;

  return (
    <>
      <Circle
        cx={CX}
        cy={CY}
        r={RING_AM}
        stroke="rgba(255,255,255,0.12)"
        strokeWidth={SIZE * 0.035}
        fill="none"
      />
      <Circle
        cx={CX}
        cy={CY}
        r={RING_PM}
        stroke="rgba(255,255,255,0.12)"
        strokeWidth={SIZE * 0.035}
        fill="none"
      />
      {blocks.map((block, index) => {
        const color = BLOCK_COLORS[block.kind] ?? BLOCK_COLORS.free;
        const amStart = Math.max(0, block.startMin);
        const amEnd = Math.min(720, block.endMin);
        const pmStart = Math.max(720, block.startMin);
        const pmEnd = Math.min(1440, block.endMin);

        return (
          <React.Fragment key={`${block.startMin}-${block.endMin}-${index}`}>
            {amEnd > amStart && (
              <Path
                d={arcPath(RING_AM, amStart, amEnd)}
                stroke={color}
                strokeWidth={SIZE * 0.035}
                strokeLinecap="butt"
                fill="none"
                opacity={0.9}
              />
            )}
            {pmEnd > pmStart && (
              <Path
                d={arcPath(RING_PM, pmStart - 720, pmEnd - 720)}
                stroke={color}
                strokeWidth={SIZE * 0.035}
                strokeLinecap="butt"
                fill="none"
                opacity={0.9}
              />
            )}
          </React.Fragment>
        );
      })}
    </>
  );
};

// ─── Sub-components ───────────────────────────────────────────────────────────

const TickMarks: React.FC = () => (
  <>
    {Array.from({ length: 60 }, (_, i) => {
      const angle = (i / 60) * 360 - 90;
      const isMajor = i % 5 === 0;
      const r1 = isMajor ? R * 0.80 : R * 0.85;
      const r2 = R * 0.90;
      const p1 = polarToCartesian(angle, r1);
      const p2 = polarToCartesian(angle, r2);
      return (
        <Line
          key={i}
          x1={p1.x} y1={p1.y}
          x2={p2.x} y2={p2.y}
          stroke={isMajor ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.25)'}
          strokeWidth={isMajor ? 2 : 1}
          strokeLinecap="round"
        />
      );
    })}
  </>
);

const HourNumerals: React.FC = () => (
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
          fontWeight="400"
          fill="rgba(255,255,255,0.75)"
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

interface DividedClockProps {
  blocks?: ScheduleBlock[];
}

export function DividedClock({ blocks }: DividedClockProps) {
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

  useEffect(() => {
    const id = setInterval(() => {
      const now = new Date();
      setTimeState({
        hours:        now.getHours(),
        minutes:      now.getMinutes(),
        seconds:      now.getSeconds(),
        milliseconds: now.getMilliseconds(),
      });
    }, 50);
    return () => clearInterval(id);
  }, []);

  const angles = getAngles(timeState);
  const { hours } = timeState;
  const currentMin = timeState.hours * 60 + timeState.minutes;
  const activeBlock = blocks?.find(
    (block) => currentMin >= block.startMin && currentMin < block.endMin
  );
  const activeTint = activeBlock ? BLOCK_COLORS[activeBlock.kind] : null;

  const gradientColors: [string, string, string, string, string, string] =
  hours >= 0 && hours < 6
    ? ['#0a0e27', '#0f1a3a', '#1a2744', '#0f1a3a', '#0a0e27', '#0a0e27']   // night   — deep blue
    : hours >= 6 && hours < 12
    ? ['#f9e0a2', '#FAC775', '#FAC775', '#C8873A', '#C8873A', '#b5722a']   // morning — orange
    : hours >= 12 && hours < 18
    ? ['#7a0000', '#C0392B', '#E74C3C', '#C0392B', '#922b21', '#7a0000']   // afternoon — deep red
    : ['#1a0a2e', '#4a1a7a', '#7B2FBE', '#4a1a7a', '#3d1566', '#1a0a2e']; // evening — purple

  return (
    <LinearGradient
      colors={gradientColors}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={styles.container}
    >
      <View style={[styles.faceWrapper, {
        width: SIZE,
        height: SIZE,
        borderColor: 'rgba(255,255,255,0.15)',
      }]}>
        <LinearGradient
          colors={['#1a1a2e', '#0d0d0d', '#0d0d0d', '#1a1a1a']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {activeTint && (
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: activeTint, opacity: 0.28 },
            ]}
          />
        )}
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <ScheduleRing blocks={blocks} />
          <TickMarks />
          <HourNumerals />
          <Hand angleDeg={angles.hour}   length={R * 0.50} width={5}   color="rgba(255,255,255,0.95)" tailLength={R * 0.08} />
          <Hand angleDeg={angles.minute} length={R * 0.70} width={3}   color="rgba(255,255,255,0.95)" tailLength={R * 0.10} />
          <Hand angleDeg={angles.second} length={R * 0.78} width={1.5} color="#FF6B4A"                tailLength={R * 0.18} />
          <Circle cx={CX} cy={CY} r={5} fill="rgba(255,255,255,0.9)" />
          <Circle cx={CX} cy={CY} r={2} fill="#FF6B4A" />
        </Svg>
      </View>
    </LinearGradient>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
    borderRadius: 32,
  },
  faceWrapper: {
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default DividedClock;