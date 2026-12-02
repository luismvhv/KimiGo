/** Ficha de diccionario de una palabra, con el mismo contenido que la hoja de Kantoro. */
import { Fragment } from 'preact';
import type { DictCard } from '../../core/content/schema.ts';
import { t } from '../../i18n/index.ts';
import { speak } from '../../engines/tts/index.ts';

export function DictSheet({ card, gloss, onClose }: { card: DictCard; gloss?: string; onClose: () => void }) {
  return (
    <div class="sheet" role="dialog" aria-modal="true" aria-label={card.s}>
      <div class="back" onClick={onClose} />
      <div class="panel">
        <button class="icon-btn x" onClick={onClose} aria-label={t('common.close')}>
          ✕
        </button>
        <div class="dict-hd">
          <span class="bigw">{card.s}</span>
          <span class="rd">{card.k}</span>
          <span class="rm">{card.r}</span>
          <button class="icon-btn" onClick={() => speak(card.k)} aria-label={t('common.listen')}>
            🔊
          </button>
        </div>
        {gloss && <p style={{ margin: '6px 0 0', fontSize: '1.1rem' }}>{gloss}</p>}

        <h4>{t('dict.meaning')}</h4>
        {card.entries.length ? (
          card.entries.map((e, i) => (
            <div class="ent" key={i}>
              <div>
                {e.forms.length > 0 && <b class="ja">{e.forms.slice(0, 3).join('・')} </b>}
                {e.readings.slice(0, 3).map((r, k) => (
                  <span key={k}>
                    {k > 0 && ' · '}
                    <span class="ja">{r.kana}</span> <i>{r.romaji}</i>
                  </span>
                ))}{' '}
                {e.common && <span class="chip c">{t('dict.common')}</span>}
              </div>
              {e.es.length > 0 && <div class="small">ES: {e.es.join('; ')}</div>}
              <ol>
                {e.senses.map((s, k) => (
                  <li key={k}>
                    {s.pos.map((p) => (
                      <span class="chip" key={p}>
                        {p}
                      </span>
                    ))}
                    {s.misc.map((p) => (
                      <span class="chip m" key={p}>
                        {p}
                      </span>
                    ))}
                    {s.field.map((p) => (
                      <span class="chip" key={p}>
                        {p}
                      </span>
                    ))}
                    {(s.pos.length || s.misc.length || s.field.length) > 0 && <br />}
                    {s.g.join('; ')}
                    {s.info.length > 0 && <span class="lbl"> ({s.info.join('; ')})</span>}
                  </li>
                ))}
              </ol>
            </div>
          ))
        ) : (
          <p class="muted">{t('dict.none')}</p>
        )}

        {card.kanji.length > 0 && (
          <>
            <h4>{t('dict.kanji')}</h4>
            {card.kanji.map((k) => (
              <div class="kj" key={k.c}>
                <div>
                  <a
                    class="kc"
                    href={`#/fude/c/${encodeURIComponent(k.c)}`}
                    style={{ textDecoration: 'none', display: 'block' }}
                    onClick={onClose}
                  >
                    {k.c}
                  </a>
                  <div class="kmeta">
                    {k.strokes && <div>{t('dict.strokes', { n: k.strokes })}</div>}
                    {k.jlpt && <div>JLPT N{k.jlpt}</div>}
                    {k.grade && k.grade <= 6 && <div>{t('dict.grade', { n: k.grade })}</div>}
                  </div>
                </div>
                <div class="small">
                  <div>
                    <b>{(k.es?.length ? k.es : (k.en ?? [])).join(', ')}</b>
                  </div>
                  {k.on && k.on.length > 0 && (
                    <div>
                      <span class="lbl">{t('dict.on')}:</span>{' '}
                      {k.on.map((x, i) => (
                        <span key={i}>
                          {i > 0 && ' · '}
                          <span class="ja">{x.kana}</span> {x.romaji}
                        </span>
                      ))}
                    </div>
                  )}
                  {k.kun && k.kun.length > 0 && (
                    <div>
                      <span class="lbl">{t('dict.kun')}:</span>{' '}
                      {k.kun.map((x, i) => (
                        <span key={i}>
                          {i > 0 && ' · '}
                          <span class="ja">{x.kana}</span> {x.romaji}
                        </span>
                      ))}
                    </div>
                  )}
                  {k.words && k.words.length > 0 && (
                    <div style={{ marginTop: 4 }}>
                      <span class="lbl">{t('dict.freq')}:</span>
                      {k.words.map((w, i) => (
                        <div key={i}>
                          <span class="ja">{w.f}</span> <i>{w.romaji}</i> — {w.g}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </>
        )}

        {card.grammar.length > 0 && (
          <>
            <h4>{t('dict.usage')}</h4>
            <div class="gr">
              {card.grammar.map((gr, i) => (
                <Fragment key={i}>
                  <span class="ja">{gr.s}</span>
                  <span>
                    {gr.romaji && <i>{gr.romaji} — </i>}
                    {gr.desc}
                  </span>
                </Fragment>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
