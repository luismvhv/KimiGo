import { describe, expect, it } from 'vitest';
import { joinRomaji, romajiPlan, type RomajiTok } from '../../src/core/jp/romaji.ts';
import { pickJapaneseVoice } from '../../src/engines/tts/index.ts';

/** Tokens de kuromoji grabados («surface/pos/pos_detail_1/basic_form[/pronunciation]»). */
const toks = (s: string): RomajiTok[] =>
  s.split('  ').map((x) => {
    const [surface_form, pos, pos_detail_1, basic_form, pronunciation] = x.split('/');
    return { surface_form: surface_form!, pos, pos_detail_1, basic_form, pronunciation };
  });

// conversor kana → rōmaji mínimo para los casos del test (en la app lo hace el motor de Kantoro)
const KANA: Record<string, string> = {
  しゅみ: 'shumi',
  なん: 'nan',
  です: 'desu',
  か: 'ka',
  まって: 'matte',
  ください: 'kudasai',
  ちょっと: 'chotto',
  やまだ: 'yamada',
  さん: 'san',
  がくせい: 'gakusei',
  じゃ: 'ja',
  ありません: 'arimasen',
  こんにちわ: 'konnichiwa',
  えき: 'eki',
  いきました: 'ikimashita',
  おちゃ: 'ocha',
};
const rom = (ja: string, t: RomajiTok[]) => {
  const plan = romajiPlan(ja, t);
  if (!plan) return undefined;
  return joinRomaji(
    plan,
    plan.flatMap((p) => ('kana' in p ? [KANA[p.kana] ?? `?${p.kana}`] : [])),
  );
};

describe('rōmaji de frases (KG-11)', () => {
  it('partícula は → wa y la lectura sale de las marcas', () => {
    expect(
      rom(
        '{趣味|しゅみ}は{何|なん}ですか。',
        toks(
          '趣味/名詞/一般/趣味  は/助詞/係助詞/は  何/名詞/代名詞/何  です/助動詞/*/です  か/助詞/終助詞/か  。/記号/句点/。',
        ),
      ),
    ).toBe('shumi wa nan desu ka.');
  });
  it('へ y を como partículas; los auxiliares se pegan al verbo', () => {
    expect(
      rom(
        '{駅|えき}へ{行|い}きました。',
        toks(
          '駅/名詞/一般/駅  へ/助詞/格助詞/へ  行き/動詞/自立/行く  まし/助動詞/*/ます  た/助動詞/*/た  。/記号/句点/。',
        ),
      ),
    ).toBe('eki e ikimashita.');
  });
  it('て se pega al verbo y la っ final se convierte junto (matte, no ma’te)', () => {
    expect(
      rom(
        'ちょっとまってください。',
        toks(
          'ちょっと/副詞/助詞類接続/ちょっと  まっ/動詞/自立/まつ  て/助詞/接続助詞/て  ください/動詞/自立/くださる  。/記号/句点/。',
        ),
      ),
    ).toBe('chotto matte kudasai.');
  });
  it('tratamientos con guion y «ja arimasen» separado', () => {
    expect(rom('{山田|やまだ}さん', toks('山田/名詞/固有名詞/山田  さん/名詞/接尾/さん'))).toBe('yamada-san');
    expect(
      rom(
        '{学生|がくせい}じゃありません',
        toks('学生/名詞/一般/学生  じゃ/助詞/副助詞/じゃ  あり/助動詞/*/ある  ませ/助動詞/*/ます  ん/助動詞/*/ん'),
      ),
    ).toBe('gakusei ja arimasen');
  });
  it('こんにちは: は dentro del saludo se lee wa por la pronunciación del analizador', () => {
    expect(rom('こんにちは。', toks('こんにちは/感動詞/*/こんにちは/コンニチワ  。/記号/句点/。'))).toBe('konnichiwa.');
  });
  it('una marca partida entre dos tokens se trata como una palabra', () => {
    expect(rom('お{茶|ちゃ}', toks('お/接頭詞/名詞接続/お  茶/名詞/一般/茶'))).toBe('ocha');
  });
  it('si los tokens no cubren la frase no hay plan (se convierte el kana entero)', () => {
    expect(romajiPlan('{趣味|しゅみ}', toks('趣/名詞/一般/趣'))).toBeUndefined();
  });
});

describe('voz japonesa', () => {
  const v = (name: string, lang: string, localService = true) => ({ name, lang, localService }) as SpeechSynthesisVoice;
  it('acepta ja-JP y ja_JP y prefiere las voces locales conocidas', () => {
    expect(pickJapaneseVoice([v('English', 'en-US'), v('Japanese Japan', 'ja_JP')])?.name).toBe('Japanese Japan');
    expect(pickJapaneseVoice([v('Google 日本語', 'ja-JP', false), v('Kyoko', 'ja-JP')])?.name).toBe('Kyoko');
    expect(pickJapaneseVoice([v('English', 'en-US')])).toBeUndefined();
  });
});
