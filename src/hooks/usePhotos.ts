import { useCallback, useEffect, useState } from 'react';
import { loadPhoto, savePhoto } from '../lib/store.ts';
import type { Photos } from '../lib/types.ts';

/** Loads each picture once and keeps it only while the board is on screen. */
export function usePhotos(ids: string[]) {
  const [photos, setPhotos] = useState<Photos>({});
  const wanted = ids.join(' ');

  useEffect(() => {
    let gone = false;
    const missing = wanted.split(' ').filter((id) => id && !(id in photos));
    for (const id of missing) {
      loadPhoto(id).then(
        (data) => {
          if (!gone) setPhotos((p) => ({ ...p, [id]: data ?? '' })); // '' marks a photo that is lost
        },
        () => undefined,
      );
    }
    return () => {
      gone = true;
    };
  }, [wanted]);

  const add = useCallback(async (id: string, data: string) => {
    await savePhoto(id, data);
    setPhotos((p) => ({ ...p, [id]: data }));
  }, []);

  return { photos, add };
}
