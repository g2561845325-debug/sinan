import { useCallback, useState } from "react"
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native"
import { useFocusEffect, useLocalSearchParams, router } from "expo-router"

import { AppFooter } from "../../../components/AppShellBits"
import { CompanyIntelligencePanel } from "../../../components/CompanyIntelligencePanel"
import { MobileReviewCard } from "../../../components/MobileReviewCard"
import { SolidButton } from "../../../components/SolidButton"
import { SolidCard } from "../../../components/SolidCard"
import { SolidTopbar } from "../../../components/SinanPrimitives"
import { getCompany, getCompanyReviews, type CompanyListItem, type ReviewListItem } from "../../../lib/api"
import { companyRecommendation, companyScore } from "../../../lib/company-metrics"
import { themed, useColors } from "../../../components/Appearance"

export default function CompanyScreen() {
  const S = useStyles()
  const colors = useColors()
  const { id } = useLocalSearchParams<{ id: string }>()
  const [company, setCompany] = useState<CompanyListItem | null>(null)
  const [retry, setRetry] = useState(0)
  const [failed, setFailed] = useState(false)

  useFocusEffect(useCallback(() => {
    let active = true
    setFailed(false)
    getCompany(id)
      .then(result => { if (active) setCompany(result) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [id, retry]))

  return <View style={S.container}>
    <SolidTopbar title="公司详情" back right={
      <SolidButton title="公司库" size="sm" variant="secondary" onPress={() => router.navigate("/search")} />
    } />
    <ScrollView contentContainerStyle={S.content}>
      {failed ? <SolidCard variant="subtle" style={S.card}>
        <Text accessibilityRole="alert" style={S.error}>公司信息暂时无法加载。</Text>
        <SolidButton title="重新加载" variant="secondary" size="sm" onPress={() => setRetry(n => n + 1)} />
      </SolidCard> : !company || company.id !== id ? (
        <ActivityIndicator accessibilityLabel="正在加载公司" style={S.loader} color={colors.primary} />
      ) : <>
        <CompanyIntelligencePanel company={company} />
        <CompanyReviews key={company.id} company={company} />
        <AppFooter />
      </>}
    </ScrollView>
  </View>
}

// A slow or failed review request must not block the rating and community links.
function CompanyReviews({ company }: { company: CompanyListItem }) {
  const S = useStyles()
  const colors = useColors()
  const [reviews, setReviews] = useState<ReviewListItem[]>()
  const [retry, setRetry] = useState(0)
  const [failed, setFailed] = useState(false)

  useFocusEffect(useCallback(() => {
    let active = true
    setReviews(undefined)
    setFailed(false)
    getCompanyReviews(company.id)
      .then(items => { if (active) setReviews(items) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [company.id, retry]))

  const count = company.reviewCount ?? reviews?.length
  const samples = company.ratingSampleCount ?? company.reviewCount ?? 0
  const score = companyScore(company)
  const recommendation = companyRecommendation(company)
  const write = () => router.push({ pathname: "/submit", params: { companyId: company.id } })

  return <View style={S.reviews}>
    <View style={S.sectionHeader}>
      <View style={S.heading}>
        <Text accessibilityRole="header" style={S.sectionTitle}>公开长评价</Text>
        {count != null && count > 0 && <Text style={S.meta}>{count} 条</Text>}
      </View>
      <SolidButton title="写匿名评价" variant="secondary" size="sm" onPress={write} />
    </View>
    {samples > 0 && score !== "—" && <View style={S.summary}>
      <Text style={S.label}>长评价 {score} / 10</Text>
      <Text style={S.meta}>{samples} 份样本</Text>
      {recommendation !== "—" && <Text style={S.meta}>{recommendation} 推荐入职</Text>}
    </View>}
    {failed ? <SolidCard variant="subtle" style={S.card}>
      <Text accessibilityRole="alert" style={S.error}>长评价暂时无法加载。</Text>
      <SolidButton title="重试加载评价" variant="secondary" size="sm" onPress={() => setRetry(n => n + 1)} />
    </SolidCard> : !reviews ? <ActivityIndicator accessibilityLabel="正在加载评价" color={colors.muted} />
      : reviews.length === 0 ? <SolidCard variant="subtle" style={S.card}>
        <Text style={S.label}>{count ? "暂无可查看的长评价" : "还没有公开的长评价"}</Text>
        <Text style={S.meta}>你可以单独打分，也可以写下自己的工作经历。</Text>
      </SolidCard> : reviews.map(review =>
        <MobileReviewCard
          key={review.id}
          review={review}
          companyId={company.id}
          showDetailLink={false}
          showDiscussionAction={false}
          onBlocked={() => setReviews(current => current?.filter(item => item.id !== review.id))}
        />
      )}
  </View>
}

const useStyles = themed(colors => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { width: "100%", maxWidth: 760, alignSelf: "center", padding: 16, gap: 18, paddingBottom: 40 },
  loader: { marginTop: 64 },
  card: { padding: 16, gap: 8 },
  error: { color: colors.danger, fontWeight: "700", lineHeight: 21 },
  reviews: { gap: 12 },
  sectionHeader: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 },
  heading: { flexDirection: "row", gap: 8, alignItems: "baseline", flexWrap: "wrap" },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: colors.ink },
  label: { color: colors.ink, fontSize: 14, fontWeight: "700", lineHeight: 21 },
  meta: { fontSize: 13, color: colors.muted, lineHeight: 20 },
  summary: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 12, rowGap: 4 },
}))
