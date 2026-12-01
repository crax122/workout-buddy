import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { cardioSessions, fatigueSessions } from '../data/cardioSessions';

export default function RandomCardioScreen() {
  const navigation = useNavigation();
  const [isTiredAnswer, setIsTiredAnswer] = useState(null);
  const [selectedCardio, setSelectedCardio] = useState(null);
  const [fatigueIndex, setFatigueIndex] = useState(0);

  const defaultAge = 44;
  const defaultRestingHR = 70;
  const defaultMaxHR = 220 - defaultAge;
  const getKarvonen = (percent) =>
    Math.round(((defaultMaxHR - defaultRestingHR) * (percent / 100)) + defaultRestingHR);

  const zones = [
    { percent: 50, label: 'Warm Up / Recovery' },
    { percent: 60, label: 'Fat Burn' },
    { percent: 70, label: 'Aerobic Zone (Endurance)' },
    { percent: 80, label: 'Anaerobic Zone (Resistance)' },
    { percent: 90, label: 'VO2 Max (Maximum Effort)' },
    { percent: 100, label: 'Maximum Heart Rate' }
  ];

  const handleAnswer = (tired) => {
    setIsTiredAnswer(tired);
    if (tired) {
      const keys = ['A', 'B'];
      const key = keys[fatigueIndex % 2];
      const session = fatigueSessions[key];
      setSelectedCardio({
        name: session.name,
        protocol: session.protocol,
        duration: session.duration,
        note: session.advantage,
        isFatigue: true
      });
      setFatigueIndex(fatigueIndex + 1);
    } else {
      const randomIndex = Math.floor(Math.random() * cardioSessions.length);
      const session = cardioSessions[randomIndex];
      setSelectedCardio({
        name: session.name,
        protocol: session.protocol,
        duration: session.duration,
        note: session.goal,
        isFatigue: false
      });
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.header}>
        <Text style={styles.title}>🎲 Cardio Aléatoire</Text>
      </View>

      <View style={styles.questionCard}>
        <Text style={styles.questionTxt}>
          Êtes-vous particulièrement fatigué aujourd&apos;hui ?
        </Text>
        <View style={styles.answerRow}>
          <TouchableOpacity
            style={[
              styles.answerBtn,
              styles.yesBtn,
              isTiredAnswer === true && styles.answerBtnSelected
            ]}
            onPress={() => handleAnswer(true)}
          >
            <Text style={styles.answerBtnTxt}>OUI</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.answerBtn,
              styles.noBtn,
              isTiredAnswer === false && styles.answerBtnSelected
            ]}
            onPress={() => handleAnswer(false)}
          >
            <Text style={styles.answerBtnTxt}>NON</Text>
          </TouchableOpacity>
        </View>
      </View>

      {selectedCardio && (
        <View style={styles.cardioCard}>
          <View style={styles.cardioTopRow}>
            <Text style={styles.cardioBadge}>
              {selectedCardio.isFatigue ? '😴 Séance adaptée (Fatigue)' : '💪 Séance normale (10 choix)'}
            </Text>
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => {
                setSelectedCardio(null);
                setIsTiredAnswer(null);
              }}
            >
              <Text style={styles.clearBtnTxt}>🗑️ Effacer</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.cardioName}>{selectedCardio.name}</Text>
          <Text style={styles.cardioProtocol}>{selectedCardio.protocol}</Text>
          <Text style={styles.cardioDuration}>⏱ {selectedCardio.duration}</Text>
          <Text style={styles.cardioNote}>
            {selectedCardio.isFatigue ? '💡 ' : '🎯 '}
            {selectedCardio.note}
          </Text>

          <View style={styles.cardioZonesMini}>
            <Text style={styles.cardioZonesMiniTitle}>
              ❤️ Vos Zones (Âge: {defaultAge} • Repos: {defaultRestingHR} BPM • Max: {defaultMaxHR} BPM) :
            </Text>
            <Text style={styles.cardioZonesMiniTxt}>
              50%: {getKarvonen(50)} BPM • 60%: {getKarvonen(60)} BPM • 70%: {getKarvonen(70)} BPM • 80%: {getKarvonen(80)} BPM • 90%: {getKarvonen(90)} BPM
            </Text>
          </View>

          <TouchableOpacity
            style={styles.startBtn}
            onPress={() => {
              const zonesSummary = zones
                .map(z => `${z.percent}% (${z.label}): ${getKarvonen(z.percent)} BPM`)
                .join(' | ');
              navigation.navigate('ActiveWorkout', {
                workoutName: 'Cardio: ' + selectedCardio.name,
                exercises: [
                  {
                    id: Date.now().toString(),
                    name: selectedCardio.name,
                    type: 'time',
                    durationSeconds: 15 * 60,
                    restTime: 0,
                    completed: false,
                    protocol: selectedCardio.protocol,
                    cardioInfo: {
                      age: defaultAge,
                      restingHR: defaultRestingHR,
                      maxHR: defaultMaxHR,
                      zones: zones.map(z => ({
                        percent: z.percent,
                        label: z.label,
                        bpm: getKarvonen(z.percent)
                      }))
                    },
                    notes: `${selectedCardio.protocol}\nZones (Âge ${defaultAge}, Repos ${defaultRestingHR} BPM, Max ${defaultMaxHR} BPM) : ${zonesSummary}`
                  }
                ]
              });
            }}
          >
            <Text style={styles.startBtnTxt}>▶ DÉMARRER CE CARDIO</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={styles.backBtn} onPress={() => navigation.navigate('Home')}>
        <Text style={styles.backBtnTxt}>BACK TO HOME</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 16 },
  header: { alignItems: 'center', marginVertical: 14 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#4caf50' },
  questionCard: { backgroundColor: '#fff', padding: 18, borderRadius: 14, marginBottom: 16, elevation: 2, borderWidth: 1, borderColor: '#ddd' },
  questionTxt: { fontSize: 17, fontWeight: 'bold', color: '#1b2a47', textAlign: 'center', marginBottom: 14 },
  answerRow: { flexDirection: 'row', gap: 12 },
  answerBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  yesBtn: { backgroundColor: '#ff9800' },
  noBtn: { backgroundColor: '#4caf50' },
  answerBtnSelected: { borderColor: '#1b2a47' },
  answerBtnTxt: { color: '#fff', fontSize: 17, fontWeight: 'bold' },
  cardioCard: { backgroundColor: '#e6f7f6', padding: 16, borderRadius: 14, marginBottom: 18, borderWidth: 2, borderColor: '#0bc0af' },
  cardioTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardioBadge: { fontSize: 12, fontWeight: 'bold', color: '#0bc0af', flex: 1 },
  clearBtn: { backgroundColor: '#ffebee', paddingVertical: 5, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: '#ef9a9a' },
  clearBtnTxt: { color: '#c62828', fontSize: 12, fontWeight: 'bold' },
  cardioName: { fontSize: 18, fontWeight: 'bold', color: '#1b2a47', marginBottom: 6 },
  cardioProtocol: { fontSize: 15, color: '#333', marginBottom: 6, fontStyle: 'italic' },
  cardioDuration: { fontSize: 15, fontWeight: 'bold', color: '#e91e63', marginBottom: 6 },
  cardioNote: { fontSize: 14, color: '#555' },
  cardioZonesMini: { backgroundColor: '#fff', padding: 10, borderRadius: 8, marginTop: 10, borderWidth: 1, borderColor: '#ccebe8' },
  cardioZonesMiniTitle: { fontSize: 12, fontWeight: 'bold', color: '#1b2a47', marginBottom: 3 },
  cardioZonesMiniTxt: { fontSize: 12, fontWeight: 'bold', color: '#e91e63' },
  startBtn: { backgroundColor: '#1b2a47', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 14 },
  startBtnTxt: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  backBtn: { backgroundColor: '#999', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 6 },
  backBtnTxt: { color: '#fff', fontSize: 16, fontWeight: 'bold' }
});
