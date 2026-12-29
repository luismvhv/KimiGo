/** Sesión de repaso FSRS mixta: lo vencido, por menor retención (PLAN §5.4, §10.5). */
import { useEffect, useState } from 'preact/hooks';
import { dueQueue } from '../../core/srs/index.ts';
import { exerciseForCard, type Exercise } from '../../core/exercises/index.ts';
import { loadAllKanji, loadContentPool, loadKana } from '../../app/data.ts';
import { recordOutcome } from '../../app/learn.ts';
import { aiPool } from '../../app/ai.ts';
import { cards, refresh } from '../../app/store.ts';
import { db } from '../../db/index.ts';
import { asr } from '../../engines/asr/index.ts';
import { t } from '../../i18n/index.ts';
import { Player } from '../dojo/Player.tsx';
import { go } from '../shared/router.ts';
import { Yolk } from '../shared/Yolk.tsx';

export function ReviewSession({ limit = 60 }: { limit?: number }) {
  const [ex, setEx] = useState<Exercise[] | undefined>();
  const [done, setDone] = useState(false);
  useEffect(() => {
    (async () => {
      const [kana, kanji, content, ai, rows] = await Promise.all([
        loadKana(),
        loadAllKanji(),
        loadContentPool(),
        aiPool(),
        db.cards.toArray(),
      ]);
      // lo aprendido en lecciones a medida (IA) también se repasa
      const pool = { ...content, words: [...content.words, ...ai.words], phrases: [...content.phrases, ...ai.phrases] };
      const ctx = {
        kana: new Map(kana.map((k) => [k.id, k])),
        kanji: new Map(kanji.map((k) => [k.id, k])),
        pool,
        speaking: asr().available(),
        seed: 0,
      };
      const q = dueQueue(rows, new Date(), limit);
      const list: Exercise[] = [];
      q.forEach((c, i) => {
        const e = exerciseForCard(c.itemId, c.facet, { ...ctx, seed: Date.now() + i });
        if (e) list.push({ ...e, itemId: c.itemId, facet: c.facet });
      });
      setEx(list);
    })();
  }, []);
  if (!ex) return <p class="muted">{t('common.loading')}</p>;
  if (!ex.length || done)
    return (
      <div class="center stack" style={{ paddingTop: 40 }}>
        <Yolk value={1} size={120} />
        <h1>{done ? t('review.finished') : t('review.none')}</h1>
        <button class="btn yolk" onClick={() => go('/')}>
          {t('common.continue')}
        </button>
      </div>
    );
  return (
    <Player
      exercises={ex}
      onExit={() => go('/')}
      onEnd={async () => {
        await refresh();
        setDone(true);
      }}
      onResult={async (e, r) => {
        const c = cards.value.get(`${e.itemId}#${e.facet}`);
        await recordOutcome({
          itemId: e.itemId,
          facet: e.facet,
          exerciseType: e.type,
          skill: e.skill,
          deck: c?.deck,
          score: r.score,
          detail: r.detail,
          outcome: { correct: r.correct, attempts: r.attempts, hints: r.hints, ms: r.ms },
        });
      }}
    />
  );
}
