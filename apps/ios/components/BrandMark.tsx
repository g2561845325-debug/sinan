import Svg, { G, Path } from "react-native-svg"
import { useColors } from "./Appearance"

// Match the community header on the web without loading a remote image.
export function BrandMark({ size = 32 }: { size?: number }) {
  const colors = useColors()
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
      <G rotation={-10} origin="32,32" fill={colors.ink}>
        <Path d="M10 12Q11 9 16 9H54Q58 9 56 13L51 20 21 47H50Q55 47 51 52Q49 55 45 55H8Q4 55 7 50L11 44 42 17H11Q7 17 10 12Z" />
        <Path d="M46 26c.9 5.5 2.1 6.9 7.7 8-5.6 1.1-6.8 2.6-7.7 8-.9-5.4-2.2-6.9-7.7-8 5.5-1.1 6.8-2.5 7.7-8Z" />
      </G>
    </Svg>
  )
}
