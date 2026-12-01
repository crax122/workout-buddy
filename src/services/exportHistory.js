import { Share } from 'react-native';

const toIsoDate = (item) => {
  if (item && item.id && /^\d{13}$/.test(String(item.id))) {
    const d = new Date(Number(item.id));
    if (!isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }
  if (item && item.date) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return item.date;
    const parsed = new Date(item.date);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return item.date;
  }
  return new Date().toISOString().slice(0, 10);
};

const formatExportSet = (set) => {
  if (!set) return null;
  if (set.isDropSet && Array.isArray(set.drops) && set.drops.length > 0) {
    return {
      type: 'dropset',
      drops: set.drops.map(d => ({
        weight: Number(d.weight) || 0,
        reps: parseInt(d.reps, 10) || 0
      }))
    };
  }
  if (set.isRestPause && Array.isArray(set.segments) && set.segments.length > 0) {
    return {
      type: 'rest_pause',
      weight: Number(set.weight) || 0,
      miniSets: set.segments.map(seg => parseInt(seg.reps, 10) || 0)
    };
  }
  return {
    type: 'working',
    weight: Number(set.weight) || 0,
    reps: parseInt(set.reps, 10) || 0
  };
};

export const buildHistoryExportJson = (history = []) => {
  const today = new Date().toISOString().slice(0, 10);

  const workouts = (history || []).map(item => {
    const isCardioWorkout = typeof item?.name === 'string' && item.name.startsWith('Cardio:');
    const exercises = [];
    let cardio = null;

    (item?.exercises || []).forEach(ex => {
      if (!ex) return;
      if (ex.type === 'time') {
        const durationMinutes = Math.round(((ex.durationSeconds || 0) / 60) * 10) / 10;
        if (isCardioWorkout || !cardio) {
          cardio = {
            machine: ex.name || 'Cardio',
            durationMinutes
          };
        } else {
          exercises.push({
            name: ex.name,
            durationSeconds: ex.durationSeconds || 0,
            sets: []
          });
        }
        return;
      }

      const mappedSets = (ex.loggedSets || [])
        .map(formatExportSet)
        .filter(Boolean);

      const exObj = {
        name: ex.name || 'Exercice',
        sets: mappedSets
      };
      if (ex.notes && String(ex.notes).trim() !== '') {
        exObj.notes = String(ex.notes).trim();
      }
      exercises.push(exObj);
    });

    const workoutObj = {
      date: toIsoDate(item),
      routine: item?.name || 'Workout',
      exercises
    };
    if (cardio) {
      workoutObj.cardio = cardio;
    }
    return workoutObj;
  });

  return {
    exportDate: today,
    unit: 'lbs',
    workouts
  };
};

export const exportHistoryToJson = async (history = []) => {
  const payload = buildHistoryExportJson(history);
  const jsonString = JSON.stringify(payload, null, 2);
  const filename = `workout-history-${payload.exportDate}.json`;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { success: true, filename, jsonString };
    } catch (e) {
      console.error('Web JSON export error:', e);
    }
  }

  try {
    await Share.share({
      message: jsonString,
      title: filename
    });
    return { success: true, filename, jsonString };
  } catch (e) {
    console.error('Native share JSON export error:', e);
    return { success: false, error: e };
  }
};
