import React from 'react';
import GoldenGrillLogo from './GoldenGrillLogo';

export default function CustomLogo({ width = 250, height = 250, bg = '#F5F7F6' }) {
  return <GoldenGrillLogo width={width} height={height} bg={bg} />;
}
