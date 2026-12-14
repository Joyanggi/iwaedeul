import { Stack } from 'expo-router'
import { Alert, View } from 'react-native'
import { LEVEL_ART_KEY, readLevelArt } from '../core/level'
import { settingValue } from '../core/readModel'
import { LevelArtPreview } from '../records/LevelArt'
import { LEVEL_ART_CHOICES } from '../records/levelText'
import { saveSetting, useRecords } from '../state/store'
import { ListRow, Screen, Section, Text, useTheme } from '../ui'

/**
 * 설정 › 화면 › 레벨 그림(PLAN v2.9 DS10, 사람 결정 11). 누르는 즉시 저장(저장 버튼 없음), 기기 설정 levelArt(동기화하지 않음).
 * 하나 고르기는 앱의 ListRow radio, 머리는 네이티브 머리(⑪b 결정 5 — 시안의 맨 ✓·큰 제목 대신 앱의 다른 고르기·밀린 화면과 같게)
 */
export default function LevelArtScreen() {
  const t = useTheme()
  const { tables } = useRecords()
  const header = <Stack.Screen options={{ headerShown: true, title: '레벨 그림', headerStyle: { backgroundColor: t.colors.bgBody }, headerTintColor: t.colors.textPrimary }} />
  if (!tables) return <Screen>{header}<Text>설정을 여는 중입니다.</Text></Screen>
  const art = readLevelArt(settingValue(tables.settings, LEVEL_ART_KEY, null))
  return <Screen>{header}
    <View style={{ gap: t.space[2] }}>
      <Section>
        {LEVEL_ART_CHOICES.map((choice, i) => <ListRow key={choice.value} title={i === 0 ? `${choice.name} (기본)` : choice.name} description={choice.description}
          leading={<LevelArtPreview art={choice.value} />} radio selected={choice.value === art} divider={i < LEVEL_ART_CHOICES.length - 1}
          onPress={() => { try { saveSetting(LEVEL_ART_KEY, choice.value) } catch { Alert.alert('설정을 저장하지 못했습니다.') } }} />)}
      </Section>
      <Text variant="footnote" tone="secondary" style={{ paddingHorizontal: t.space[4] }}>그림만 바뀌어요. 운동 7번마다 레벨이 1 오르는 규칙과 레벨 숫자는 그대로예요.</Text>
    </View>
  </Screen>
}
