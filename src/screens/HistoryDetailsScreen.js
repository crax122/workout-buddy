import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput, Platform } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { deleteHistoryItem, updateHistoryItem } from '../services/db';
import { exportHistoryToJson, buildWorkoutExportFilename } from '../services/exportHistory';

const formatRpChain = (segments) => {
  if (!Array.isArray(segments) || segments.length === 0) return '';
  return segments
    .map((seg, i) =>
      i < segments.length - 1
        ? `${seg.reps} reps + ${seg.rest || 15}s repos`
        : `${seg.reps} reps`
    )
    .join(' + ');
};

const formatDsChain = (drops) => {
  if (!Array.isArray(drops) || drops.length === 0) return '';
  return drops.map(d => `${d.weight} lbs x ${d.reps}`).join(' → ');
};

export default function HistoryDetailsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  
  const initialHistoryItem = route.params?.historyItem;
  
  const [isEditing, setIsEditing] = useState(false);
  const [editedItem, setEditedItem] = useState(initialHistoryItem);
  const [isExporting, setIsExporting] = useState(false);

  const showMessage = (title, message) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
      window.alert(message);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleExportSingleWorkout = async () => {
    if (isExporting || !editedItem) return;
    setIsExporting(true);
    try {
      const filename = buildWorkoutExportFilename(editedItem);
      const res = await exportHistoryToJson([editedItem], { filename });
      if (res.success) {
        if (res.method === 'download') {
          showMessage('Export JSON', `Entraînement exporté (${res.filename})`);
        }
      } else {
        showMessage('Erreur', "Erreur lors de l'export JSON.");
      }
    } finally {
      setIsExporting(false);
    }
  };

  if (!editedItem) {
    return (
      <View style={styles.container}>
        <Text>No details available.</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Home')} style={styles.backBtn}>
          <Text style={styles.backBtnTxt}>RETOUR</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleSave = async () => {
    let newVolume = 0;
    const normalizedExercises = (editedItem.exercises || []).map(ex => {
      if (ex.type === 'time' || !ex.loggedSets) return ex;
      const updatedSets = ex.loggedSets.map(set => {
        if (set.isRestPause && Array.isArray(set.segments) && set.segments.length > 0) {
          const sumReps = set.segments.reduce((acc, seg) => acc + (parseInt(seg.reps) || 0), 0);
          newVolume += (parseFloat(set.weight) || 0) * sumReps;
          return {
            ...set,
            reps: String(sumReps),
            summary: formatRpChain(set.segments)
          };
        }
        if (set.isDropSet && Array.isArray(set.drops) && set.drops.length > 0) {
          let sumReps = 0;
          set.drops.forEach(d => {
            const dw = parseFloat(d.weight) || 0;
            const dr = parseInt(d.reps) || 0;
            sumReps += dr;
            newVolume += dw * dr;
          });
          return {
            ...set,
            weight: String(set.drops[0]?.weight || set.weight || '0'),
            reps: String(sumReps),
            summary: formatDsChain(set.drops)
          };
        }
        newVolume += (parseFloat(set.weight) || 0) * (parseInt(set.reps) || 0);
        return set;
      });
      return { ...ex, loggedSets: updatedSets };
    });

    const updated = { ...editedItem, exercises: normalizedExercises, volume: newVolume };
    const success = await updateHistoryItem(updated);
    
    if (success) {
      setEditedItem(updated);
      setIsEditing(false);
      window.alert("Historique mis à jour");
    } else {
      window.alert("Erreur lors de la mise à jour");
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{editedItem.name}</Text>
        <Text style={styles.date}>{editedItem.date}</Text>
        <Text style={styles.volume}>Total Volume: {editedItem.volume} lbs</Text>
      </View>

      <TouchableOpacity
        style={[styles.exportBtn, isExporting && { opacity: 0.6 }]}
        onPress={handleExportSingleWorkout}
        disabled={isExporting}
      >
        <Text style={styles.exportBtnTxt}>
          {isExporting ? '⏳ EXPORT EN COURS...' : '📥 EXPORT WORKOUT TO JSON'}
        </Text>
      </TouchableOpacity>

      <View style={styles.exercisesList}>
        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15}}>
          <Text style={styles.sectionTitle}>Exercises</Text>
          <TouchableOpacity onPress={() => isEditing ? handleSave() : setIsEditing(true)} style={styles.editBtn}>
            <Text style={styles.editBtnTxt}>{isEditing ? "SAUVEGARDER" : "MODIFIER"}</Text>
          </TouchableOpacity>
        </View>

        {editedItem.exercises && editedItem.exercises.map((ex, idx) => (
          <View key={ex.id || idx} style={styles.exCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={[styles.exName, { marginBottom: 0, flex: 1 }]}>{idx + 1}. {ex.name}</Text>
              {isEditing && (
                <TouchableOpacity
                  style={{ backgroundColor: '#ffebee', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginLeft: 8 }}
                  onPress={() => {
                    const remaining = editedItem.exercises.filter((_, eIdx) => eIdx !== idx);
                    setEditedItem({ ...editedItem, exercises: remaining });
                  }}
                >
                  <Text style={{ color: '#c62828', fontWeight: 'bold', fontSize: 14 }}>🗑️ Retirer</Text>
                </TouchableOpacity>
              )}
            </View>
            
            {ex.loggedSets && ex.loggedSets.length > 0 ? (
              ex.loggedSets.map((set, sIdx) => (
                <View key={sIdx} style={styles.setRowWrapper}>
                  {set.isRestPause && Array.isArray(set.segments) && set.segments.length > 0 ? (
                    <View style={styles.rpSetBox}>
                      <Text style={styles.setLabel}>Set {sIdx + 1} (Rest-Pause):</Text>
                      {isEditing ? (
                        <View style={{ marginTop: 6 }}>
                          <View style={styles.editInputsRow}>
                            <Text style={styles.setLabel}>Poids : </Text>
                            <TextInput
                              style={styles.editInput}
                              keyboardType="numeric"
                              value={String(set.weight)}
                              onChangeText={(val) => {
                                const newExercises = [...editedItem.exercises];
                                newExercises[idx].loggedSets[sIdx].weight = val;
                                setEditedItem({ ...editedItem, exercises: newExercises });
                              }}
                            />
                            <Text style={styles.setLabel}> lbs</Text>
                          </View>
                          {set.segments.map((seg, segIdx) => (
                            <View key={segIdx} style={[styles.editInputsRow, { marginTop: 4, flexWrap: 'wrap' }]}>
                              <Text style={styles.setLabel}>P{segIdx + 1}: </Text>
                              <TextInput
                                style={styles.editInput}
                                keyboardType="numeric"
                                value={String(seg.reps)}
                                onChangeText={(val) => {
                                  const newExercises = [...editedItem.exercises];
                                  newExercises[idx].loggedSets[sIdx].segments[segIdx].reps = val;
                                  setEditedItem({ ...editedItem, exercises: newExercises });
                                }}
                              />
                              <Text style={styles.setLabel}> reps</Text>
                              {segIdx < set.segments.length - 1 && (
                                <>
                                  <Text style={styles.setLabel}> + </Text>
                                  <TextInput
                                    style={styles.editInput}
                                    keyboardType="numeric"
                                    value={String(seg.rest || '15')}
                                    onChangeText={(val) => {
                                      const newExercises = [...editedItem.exercises];
                                      newExercises[idx].loggedSets[sIdx].segments[segIdx].rest = val;
                                      setEditedItem({ ...editedItem, exercises: newExercises });
                                    }}
                                  />
                                  <Text style={styles.setLabel}>s repos</Text>
                                </>
                              )}
                            </View>
                          ))}
                        </View>
                      ) : (
                        <Text style={styles.setDetail}>
                          {set.weight} lbs — {formatRpChain(set.segments)}
                        </Text>
                      )}
                    </View>
                  ) : set.isDropSet && Array.isArray(set.drops) && set.drops.length > 0 ? (
                    <View style={styles.rpSetBox}>
                      <Text style={styles.setLabel}>Set {sIdx + 1} (Drop Set):</Text>
                      {isEditing ? (
                        <View style={{ marginTop: 6 }}>
                          {set.drops.map((d, dIdx) => (
                            <View key={dIdx} style={[styles.editInputsRow, { marginTop: 4, flexWrap: 'wrap' }]}>
                              <Text style={styles.setLabel}>{dIdx === 0 ? 'Départ:' : `Drop ${dIdx}:`} </Text>
                              <TextInput
                                style={styles.editInput}
                                keyboardType="numeric"
                                value={String(d.weight)}
                                onChangeText={(val) => {
                                  const newExercises = [...editedItem.exercises];
                                  newExercises[idx].loggedSets[sIdx].drops[dIdx].weight = val;
                                  setEditedItem({ ...editedItem, exercises: newExercises });
                                }}
                              />
                              <Text style={styles.setLabel}> lbs × </Text>
                              <TextInput
                                style={styles.editInput}
                                keyboardType="numeric"
                                value={String(d.reps)}
                                onChangeText={(val) => {
                                  const newExercises = [...editedItem.exercises];
                                  newExercises[idx].loggedSets[sIdx].drops[dIdx].reps = val;
                                  setEditedItem({ ...editedItem, exercises: newExercises });
                                }}
                              />
                              <Text style={styles.setLabel}> reps</Text>
                            </View>
                          ))}
                        </View>
                      ) : (
                        <Text style={styles.setDetail}>
                          {formatDsChain(set.drops)}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <View style={styles.setRow}>
                      <Text style={styles.setLabel}>Set {sIdx + 1}:</Text>
                      {isEditing ? (
                        <View style={styles.editInputsRow}>
                          <TextInput 
                            style={styles.editInput} 
                            keyboardType="numeric"
                            value={String(set.weight)}
                            onChangeText={(val) => {
                              const newExercises = [...editedItem.exercises];
                              newExercises[idx].loggedSets[sIdx].weight = val;
                              setEditedItem({...editedItem, exercises: newExercises});
                            }}
                          />
                          <Text style={styles.setLabel}> lbs x </Text>
                          <TextInput 
                            style={styles.editInput} 
                            keyboardType="numeric"
                            value={String(set.reps)}
                            onChangeText={(val) => {
                              const newExercises = [...editedItem.exercises];
                              newExercises[idx].loggedSets[sIdx].reps = val;
                              setEditedItem({...editedItem, exercises: newExercises});
                            }}
                          />
                          <Text style={styles.setLabel}> reps</Text>
                        </View>
                      ) : (
                        <Text style={styles.setDetail}>
                          {set.weight} lbs x {set.reps} reps
                        </Text>
                      )}
                    </View>
                  )}
                </View>
              ))
            ) : ex.type === 'time' ? (
              <View style={styles.setRow}>
                <Text style={styles.setDetail}>
                  ⏱ Durée : {Math.floor((ex.durationSeconds || 0) / 60)}m {(ex.durationSeconds || 0) % 60}s
                </Text>
                {isEditing && (
                  <View style={[styles.editInputsRow, { gap: 8, marginLeft: 15 }]}>
                    <TouchableOpacity
                      style={{ backgroundColor: '#ffe6e6', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
                      onPress={() => {
                        const newExercises = [...editedItem.exercises];
                        newExercises[idx].durationSeconds = Math.max(0, (ex.durationSeconds || 0) - 60);
                        setEditedItem({ ...editedItem, exercises: newExercises });
                      }}
                    >
                      <Text style={{ color: '#d32f2f', fontWeight: 'bold', fontSize: 15 }}>-1m</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: '#e6f7f6', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
                      onPress={() => {
                        const newExercises = [...editedItem.exercises];
                        newExercises[idx].durationSeconds = (ex.durationSeconds || 0) + 60;
                        setEditedItem({ ...editedItem, exercises: newExercises });
                      }}
                    >
                      <Text style={{ color: '#0bc0af', fontWeight: 'bold', fontSize: 15 }}>+1m</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ) : (
              <Text style={styles.setDetail}>Aucun set loggé.</Text>
            )}

            {isEditing && ex.type !== 'time' && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <TouchableOpacity
                  style={{ backgroundColor: '#0bc0af', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 }}
                  onPress={() => {
                    const newExercises = [...editedItem.exercises];
                    const currentLogged = newExercises[idx].loggedSets || [];
                    const lastWeight = currentLogged.length > 0 ? currentLogged[currentLogged.length - 1].weight : '20';
                    newExercises[idx].loggedSets = [...currentLogged, { weight: String(lastWeight), reps: '10' }];
                    setEditedItem({ ...editedItem, exercises: newExercises });
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>+ 1 Série</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ backgroundColor: '#ff9800', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 }}
                  onPress={() => {
                    const newExercises = [...editedItem.exercises];
                    const currentLogged = newExercises[idx].loggedSets || [];
                    const lastWeight = currentLogged.length > 0 ? currentLogged[currentLogged.length - 1].weight : '20';
                    newExercises[idx].loggedSets = [
                      ...currentLogged,
                      {
                        weight: String(lastWeight),
                        reps: '15',
                        isRestPause: true,
                        segments: [
                          { reps: '8', rest: '20' },
                          { reps: '4', rest: '20' },
                          { reps: '3', rest: '' }
                        ]
                      }
                    ];
                    setEditedItem({ ...editedItem, exercises: newExercises });
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>+ 1 Rest-Pause</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ backgroundColor: '#7b1fa2', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 }}
                  onPress={() => {
                    const newExercises = [...editedItem.exercises];
                    const currentLogged = newExercises[idx].loggedSets || [];
                    const lastWeight = parseFloat(currentLogged.length > 0 ? currentLogged[currentLogged.length - 1].weight : '40') || 40;
                    const w1 = Math.max(0, Math.round((lastWeight * 0.8) / 2.5) * 2.5);
                    const w2 = Math.max(0, Math.round((w1 * 0.8) / 2.5) * 2.5);
                    newExercises[idx].loggedSets = [
                      ...currentLogged,
                      {
                        weight: String(lastWeight),
                        reps: '30',
                        isDropSet: true,
                        drops: [
                          { weight: String(lastWeight), reps: '8' },
                          { weight: String(w1), reps: '10' },
                          { weight: String(w2), reps: '12' }
                        ]
                      }
                    ];
                    setEditedItem({ ...editedItem, exercises: newExercises });
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 13 }}>+ 1 Drop Set</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Notes Section */}
            {isEditing ? (
              <TextInput
                style={styles.notesInput}
                placeholder="Notes / Ajustements..."
                value={ex.notes || ''}
                multiline
                onChangeText={(val) => {
                  const newExercises = [...editedItem.exercises];
                  newExercises[idx] = { ...newExercises[idx], notes: val, noteUpdatedAt: Date.now() };
                  setEditedItem({...editedItem, exercises: newExercises});
                }}
              />
            ) : ex.notes ? (
              <Text style={styles.notesText}>Notes: {ex.notes}</Text>
            ) : null}
          </View>
        ))}
      </View>

      <View style={{flexDirection: 'row', gap: 15, marginBottom: 60}}>
        <TouchableOpacity style={[styles.backBtn, {flex: 1, marginBottom: 0, backgroundColor: '#ff4d4d'}]} onPress={async () => {
          if (window.confirm("Détruire cet historique ?")) {
            const success = await deleteHistoryItem(editedItem);
            if (success) {
              navigation.navigate('Home');
            } else {
              window.alert("Erreur lors de la suppression");
            }
          }
        }}>
          <Text style={styles.backBtnTxt}>SUPPRIMER</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={[styles.backBtn, {flex: 1, marginBottom: 0}]} onPress={() => navigation.navigate('Home')}>
          <Text style={styles.backBtnTxt}>RETOUR</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 16 },
  header: { alignItems: 'center', marginVertical: 14, backgroundColor: '#fff', padding: 18, borderRadius: 12 },
  title: { fontSize: 22, fontWeight: 'bold', color: '#0bc0af', marginBottom: 6 },
  date: { fontSize: 15, color: '#666', marginBottom: 6 },
  volume: { fontSize: 17, fontWeight: 'bold', color: '#333' },
  exportBtn: { backgroundColor: '#00796b', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', marginBottom: 16 },
  exportBtnTxt: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  exercisesList: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  editBtn: { backgroundColor: '#0bc0af', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  editBtnTxt: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  exCard: { backgroundColor: '#fff', padding: 16, borderRadius: 12, marginBottom: 12, elevation: 1 },
  exName: { fontSize: 17, fontWeight: 'bold', marginBottom: 6, color: '#1b2a47' },
  setRowWrapper: { marginBottom: 6 },
  rpSetBox: { marginLeft: 10, marginBottom: 4 },
  setRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4, marginLeft: 10 },
  setLabel: { fontSize: 15, color: '#555', fontWeight: 'bold' },
  setDetail: { fontSize: 15, color: '#555', marginLeft: 6 },
  editInputsRow: { flexDirection: 'row', alignItems: 'center', marginLeft: 6 },
  editInput: { borderBottomWidth: 1, borderBottomColor: '#0bc0af', fontSize: 15, minWidth: 36, textAlign: 'center', padding: 0 },
  notesInput: { marginTop: 10, backgroundColor: '#f9f9f9', padding: 10, borderRadius: 8, fontSize: 14, minHeight: 50, textAlignVertical: 'top' },
  notesText: { marginTop: 10, fontSize: 14, color: '#666', fontStyle: 'italic', backgroundColor: '#f9f9f9', padding: 8, borderRadius: 8 },
  backBtn: { backgroundColor: '#999', padding: 15, borderRadius: 12, alignItems: 'center', marginBottom: 40 },
  backBtnTxt: { color: '#fff', fontSize: 16, fontWeight: 'bold' }
});
