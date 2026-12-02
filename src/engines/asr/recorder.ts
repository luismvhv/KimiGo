/** Grabación paralela con MediaRecorder para la escucha A/B (tu voz ↔ nativa). */
export async function startRecording(): Promise<{ stop: () => Promise<string | undefined> }> {
  let stream: MediaStream | undefined;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    return { stop: async () => undefined };
  }
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  rec.start();
  return {
    stop: () =>
      new Promise((resolve) => {
        rec.onstop = () => {
          stream!.getTracks().forEach((t) => t.stop());
          resolve(chunks.length ? URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })) : undefined);
        };
        if (rec.state !== 'inactive') rec.stop();
        else resolve(undefined);
      }),
  };
}
