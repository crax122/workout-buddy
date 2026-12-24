import { Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const formatLocalIsoDate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const parseWeight = (value) => {
  const normalized = String(value ?? '').trim().replace(',', '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
};

const sanitizeFilenamePart = (value) => {
  const slug = String(value || 'workout')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'workout';
};

export const toIsoDate = (item) => {
  if (item && item.id && /^\d{13}$/.test(String(item.id))) {
    const d = new Date(Number(item.id));
    if (!isNaN(d.getTime())) {
      return formatLocalIsoDate(d);
    }
  }
  if (item && item.date) {
    const raw = String(item.date).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const parsed = new Date(raw);
    if (!isNaN(parsed.getTime())) {
      return formatLocalIsoDate(parsed);
    }
    return raw;
  }
  return formatLocalIsoDate(new Date());
};

export const buildWorkoutExportFilename = (item) => {
  const dateStr = toIsoDate(item);
  const routineSlug = sanitizeFilenamePart(item?.name);
  return `workout-${routineSlug}-${dateStr}.json`;
};

const formatExportSet = (set) => {
  if (!set) return null;
  if (set.isDropSet && Array.isArray(set.drops) && set.drops.length > 0) {
    return {
      type: 'dropset',
      drops: set.drops.map(d => ({
        weight: parseWeight(d.weight),
        reps: parseInt(d.reps, 10) || 0
      }))
    };
  }
  if (set.isRestPause && Array.isArray(set.segments) && set.segments.length > 0) {
    return {
      type: 'rest_pause',
      weight: parseWeight(set.weight),
      miniSets: set.segments.map(seg => parseInt(seg.reps, 10) || 0)
    };
  }
  return {
    type: 'working',
    weight: parseWeight(set.weight),
    reps: parseInt(set.reps, 10) || 0
  };
};

export const buildHistoryExportJson = (history = []) => {
  const today = formatLocalIsoDate(new Date());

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

export const exportHistoryToJson = async (history = [], options = {}) => {
  const payload = buildHistoryExportJson(history);
  const jsonString = JSON.stringify(payload, null, 2);
  const filename = options.filename || `workout-history-${payload.exportDate}.json`;

  if (
    Platform.OS === 'web' &&
    typeof document !== 'undefined' &&
    typeof document.createElement === 'function'
  ) {
    try {
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { success: true, filename, jsonString, method: 'download' };
    } catch (e) {
      console.error('Web JSON export error:', e);
      return { success: false, error: e };
    }
  }

  try {
    const file = new File(Paths.cache, filename);
    file.create({ overwrite: true });
    file.write(jsonString, { encoding: 'utf8' });

    const canShareFile = await Sharing.isAvailableAsync();
    if (canShareFile) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle: filename
      });
      return { success: true, filename, jsonString, fileUri: file.uri, method: 'file-share' };
    }
  } catch (e) {
    console.error('Native file JSON export error:', e);
  }

  try {
    await Share.share({
      message: jsonString,
      title: filename
    });
    return { success: true, filename, jsonString, method: 'share' };
  } catch (e) {
    console.error('Native share JSON export error:', e);
    return { success: false, error: e };
  }
};
