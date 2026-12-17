import type { Progress } from '@/domain/progress';
import { logger } from '@/lib/logger';
import type { RemoteProgressRepository } from '../ports';
import { parseProgress } from '../progressSchema';
import { getFirebaseFirestore, type FirebaseConfig } from './firebaseApp';

const USERS_COLLECTION = 'users';

function toFirestorePayload(progress: Progress): Progress {
  return {
    schemaVersion: 2,
    settings: {
      theme: progress.settings.theme,
      practiceCount: progress.settings.practiceCount,
      dailyTypes: [...progress.settings.dailyTypes],
      dailyRegions: [...progress.settings.dailyRegions],
    },
    known: [...progress.known],
    favorites: [...progress.favorites],
    seen: { ...progress.seen },
    streak: {
      current: progress.streak.current,
      longest: progress.streak.longest,
      lastDay: progress.streak.lastDay,
    },
    daily: progress.daily
      ? {
          dateKey: progress.daily.dateKey,
          phraseId: progress.daily.phraseId,
        }
      : null,
    updatedAt: progress.updatedAt,
  };
}

/**
 * Cloud Firestore Lite adapter storing a single validated progress document per user at `users/{uid}`.
 */
export class FirestoreProgressRepository implements RemoteProgressRepository {
  private readonly config: FirebaseConfig;

  public constructor(config: FirebaseConfig) {
    this.config = config;
  }

  public async load(uid: string): Promise<Progress | null> {
    const [db, { doc, getDoc }] = await Promise.all([
      getFirebaseFirestore(this.config),
      import('firebase/firestore/lite'),
    ]);
    const snap = await getDoc(doc(db, USERS_COLLECTION, uid));
    if (!snap.exists()) {
      return null;
    }

    const { progress, wasValid } = parseProgress(snap.data());
    if (!wasValid) {
      logger.warn('Remote Firestore progress failed schema validation; using empty progress.');
    }
    return progress;
  }

  public async save(uid: string, progress: Progress): Promise<void> {
    const [db, { doc, setDoc }] = await Promise.all([
      getFirebaseFirestore(this.config),
      import('firebase/firestore/lite'),
    ]);
    await setDoc(doc(db, USERS_COLLECTION, uid), toFirestorePayload(progress));
  }

  public async delete(uid: string): Promise<void> {
    const [db, { deleteDoc, doc }] = await Promise.all([
      getFirebaseFirestore(this.config),
      import('firebase/firestore/lite'),
    ]);
    await deleteDoc(doc(db, USERS_COLLECTION, uid));
  }
}
