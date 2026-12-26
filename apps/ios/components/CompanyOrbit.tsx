import { useId } from "react"
import { Pressable, ScrollView, Text, View } from "react-native"
import { router } from "expo-router"
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from "react-native-svg"
import { useDirectoryStyles } from "./DirectoryUI"
import type { ForumPost } from "../lib/api"

const tones = [
  ["#D5EDFF", "#6887B8", "#1B223F"],
  ["#FFF0DC", "#DC9A69", "#472634"],
  ["#F4EEFF", "#A598DB", "#33285B"],
  ["#DCFFF4", "#60AEAC", "#123545"],
]

function Planet({ seed }: { seed: number }) {
  const id = "planet" + useId().replace(/[^a-zA-Z0-9]/g, "")
  const [light, mid, dark] = tones[seed % tones.length]
  const rotation = -18 + (seed % 4) * 8
  return <Svg width={80} height={56} viewBox="0 0 96 66" accessible={false}>
    <Defs>
      <RadialGradient id={id} cx="27%" cy="19%" r="81%" fx="27%" fy="19%">
        <Stop offset="0%" stopColor={light} />
        <Stop offset="47%" stopColor={mid} />
        <Stop offset="91%" stopColor={dark} />
        <Stop offset="100%" stopColor={mid} />
      </RadialGradient>
    </Defs>
    <G rotation={rotation} origin="48,33">
      <Ellipse cx={48} cy={33} rx={44} ry={10} stroke={mid} strokeWidth={1.2} fill="none" />
      <Circle cx={48} cy={33} r={25} fill={`url(#${id})`} />
      <Path d="M4 33a44 10 0 0 0 88 0" fill="none" stroke={light} strokeWidth={1.6} />
      <Path d="M9 34a39 7 0 0 0 78 0" fill="none" stroke={light} opacity={0.36} />
      <Circle cx="85" cy="17" r="2.2" fill={mid} />
    </G>
  </Svg>
}

export function CompanyOrbit({ posts, beforeOpen }: { posts: ForumPost[]; beforeOpen: () => void }) {
  const S = useDirectoryStyles()
  const companies = new Map(posts.filter(item => item.status === "visible").map(item => [item.companyId, item.companyName]))
  if (!companies.size) return null
  return <View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 5 }}>
      {Array.from(companies, ([companyId, name]) =>
        <Pressable key={companyId} accessibilityRole="link" accessibilityLabel={name + "社区"}
          style={({ pressed }) => [{ alignItems: "center", width: 82 }, pressed && { opacity: 0.65 }]}
          onPress={() => { beforeOpen(); router.push({ pathname: "/community", params: { companyId, name } }) }}>
          <Planet seed={Array.from(companyId).reduce((sum, c) => sum + c.charCodeAt(0), 0)} />
          <Text numberOfLines={1} style={[S.emphasis, { maxWidth: 82, fontSize: 13 }]}>{name}</Text>
        </Pressable>)}
    </ScrollView>
  </View>
}
