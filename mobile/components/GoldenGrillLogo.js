import React from 'react';
import Svg, {
  Path,
  Circle,
  Line,
  Text as SvgText,
  G,
  Ellipse,
} from 'react-native-svg';

export default function GoldenGrillLogo({
  width = 300,
  height = 250,
  bg = '#F5F7F6',
}) {
  return (
    <Svg width={width} height={height} viewBox="0 0 300 250" fill="none">
      <Path d="M0 0H300V250H0Z" fill={bg} />

      <G stroke="#171717" strokeWidth="3" strokeLinecap="round">
        <Line x1="150" y1="10" x2="150" y2="38" />
        <Line x1="116" y1="15" x2="122" y2="40" />
        <Line x1="184" y1="15" x2="178" y2="40" />
        <Line x1="84" y1="30" x2="99" y2="51" />
        <Line x1="216" y1="30" x2="201" y2="51" />
        <Line x1="58" y1="52" x2="80" y2="67" />
        <Line x1="242" y1="52" x2="220" y2="67" />
        <Line x1="40" y1="80" x2="67" y2="89" />
        <Line x1="260" y1="80" x2="233" y2="89" />
        <Line x1="32" y1="110" x2="62" y2="114" />
        <Line x1="268" y1="110" x2="238" y2="114" />
        <Line x1="31" y1="139" x2="61" y2="134" />
        <Line x1="269" y1="139" x2="239" y2="134" />
      </G>

      <G fill="#E7B72E">
        <Path d="M105 143 C88 126 91 105 108 87 C117 77 119 66 118 55 C137 73 143 91 136 108 C132 120 137 133 143 143 Z" />
        <Path d="M150 143 C132 122 135 99 147 80 C155 68 153 52 148 40 C170 53 181 75 175 98 C171 113 177 131 185 143 Z" />
        <Path d="M190 143 C178 123 183 101 198 85 C207 76 209 66 208 56 C225 75 229 98 219 116 C214 127 217 136 222 143 Z" />
      </G>

      <G fill={bg}>
        <Path d="M117 139 C108 122 112 108 123 98 C129 92 130 84 129 76 C142 91 144 106 138 118 C134 128 138 135 142 141 Z" />
        <Path d="M173 139 C164 121 166 105 176 94 C182 87 183 78 181 69 C194 87 195 104 188 119 C184 128 188 135 191 141 Z" />
      </G>

      <Ellipse cx="150" cy="106" rx="29" ry="32" fill="#FFFFFF" stroke="#171717" strokeWidth="3" />

      <Path
        d="M123 98 C119 88 126 77 137 76 C140 66 149 62 157 66 C166 63 176 70 177 80 C185 84 187 95 181 101 C174 107 163 104 156 104 C146 108 132 108 123 98 Z"
        fill="#FFFFFF"
        stroke="#171717"
        strokeWidth="3"
      />

      <Path
        d="M126 98 C140 93 161 93 176 98 L177 107 C161 103 142 103 126 108 Z"
        fill="#FFFFFF"
        stroke="#171717"
        strokeWidth="3"
      />

      <Path d="M119 119 C132 126 168 126 181 119 L183 132 C166 139 134 139 117 132 Z" fill="#FFFFFF" stroke="#171717" strokeWidth="3" />
      <Path d="M113 132 C130 142 170 142 187 132 C184 143 172 149 150 150 C128 149 116 143 113 132 Z" fill="#FFFFFF" stroke="#171717" strokeWidth="3" />

      <Path d="M37 145 L62 151 L238 151 L263 145 L251 188 C214 180 185 183 150 186 C115 183 86 180 49 188 Z" fill="#171717" />
      <Path d="M36 130 C79 127 111 126 150 128 C189 126 221 127 264 130 L251 174 C214 168 184 171 150 174 C116 171 86 168 49 174 Z" fill="#FFFFFF" stroke="#171717" strokeWidth="3" />
      <Path d="M49 145 L25 137 L43 156 L32 177 L62 167 Z" fill="#FFFFFF" stroke="#171717" strokeWidth="3" />
      <Path d="M251 145 L275 137 L257 156 L268 177 L238 167 Z" fill="#FFFFFF" stroke="#171717" strokeWidth="3" />

      <SvgText
        x="150"
        y="157"
        textAnchor="middle"
        fontSize="16"
        fontWeight="900"
        fontFamily="serif"
        fill="#171717"
        lengthAdjust="spacingAndGlyphs"
      >
        ELITE SCHOOL
      </SvgText>

      <Circle cx="89" cy="195" r="4" fill="#E7B72E" />
      <Line x1="99" y1="195" x2="123" y2="195" stroke="#E7B72E" strokeWidth="3" strokeLinecap="round" />
      <SvgText x="150" y="200" textAnchor="middle" fontSize="12" fontWeight="600" fontFamily="serif" fontStyle="italic" fill="#171717">
        Transform
      </SvgText>
      <Line x1="177" y1="195" x2="201" y2="195" stroke="#E7B72E" strokeWidth="3" strokeLinecap="round" />
      <Circle cx="211" cy="195" r="4" fill="#E7B72E" />
    </Svg>
  );
}
