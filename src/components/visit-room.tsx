"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Microphone, MicrophoneSlash, Monitor, PhoneDisconnect, VideoCamera, VideoCameraSlash } from "@phosphor-icons/react";

type Sig = { t: string; sid: string; to?: string; re?: boolean; sdp?: RTCSessionDescriptionInit; c?: RTCIceCandidateInit; cam?: boolean };
type State = "ready" | "waiting" | "joining" | "live" | "lost" | "left";
const SAY: Record<State, string> = { ready: "", waiting: "Waiting for the other person to join.", joining: "Connecting.", live: "Connected.", lost: "The connection dropped. Trying again.", left: "The other person left. They can come back while the room is open." };
/** A private call between two browsers (WebRTC). The clinician's side makes the offer, so the two never clash. */
export function VisitRoom({ id, other, lead, ice, back, link, record }: { id: string; other: string; lead: boolean; ice: RTCIceServer[]; back: string; link: string; record?: string }) {
  const [state, setState] = useState<State>("ready"), [mic, setMic] = useState(true), [cam, setCam] = useState(true), [theirCam, setTheirCam] = useState(true), [error, setError] = useState(""), [sharing, setSharing] = useState(false), [slow, setSlow] = useState(false), [has, setHas] = useState(false);
  const mine = useRef<HTMLVideoElement>(null), theirs = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), pc = useRef<RTCPeerConnection | null>(null), sid = useRef(""), peer = useRef(""), since = useRef(-1), out = useRef<Sig[]>([]), early = useRef<RTCIceCandidateInit[]>([]), timer = useRef(0), on = useRef(false), stateRef = useRef<State>("ready"), camRef = useRef(true);
  stateRef.current = state; camRef.current = cam;
  const show = useCallback(() => { if (mine.current && stream.current) mine.current.srcObject = stream.current; }, []);
  const media = useCallback(async () => {
    setError("");
    // Arriving through a link inside the site keeps the last page's rules, which switch the camera off. A fresh load fixes that.
    const rules = (document as unknown as { featurePolicy?: { allowsFeature(f: string): boolean } }).featurePolicy;
    if (rules && !rules.allowsFeature("camera") && !sessionStorage.getItem("visit:fresh")) { sessionStorage.setItem("visit:fresh", "1"); location.reload(); return false; }
    sessionStorage.removeItem("visit:fresh");
    try { stream.current = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, facingMode: "user" }, audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) {
      if ((e as Error).name === "NotAllowedError") { setError("Your browser blocked the camera or microphone. Click the icon beside the web address, allow both, then try again."); return false; }
      try { stream.current = await navigator.mediaDevices.getUserMedia({ audio: true }); setCam(false); } catch { setError("No camera or microphone was found. Plug one in, or use another device, then try again."); return false; }
    }
    setHas(true); show(); return true;
  }, [show]);
  /** Tells the other side we have gone. A beacon still arrives when the page is being closed. */
  const bye = useCallback(() => { if (sid.current) navigator.sendBeacon?.(`/api/visit/${id}`, new Blob([JSON.stringify({ since: 0, send: [{ t: "bye", sid: sid.current }] })], { type: "application/json" })); sid.current = ""; }, [id]);
  useEffect(() => { media(); addEventListener("pagehide", bye); return () => { removeEventListener("pagehide", bye); on.current = false; clearTimeout(timer.current); bye(); pc.current?.close(); stream.current?.getTracks().forEach((t) => t.stop()); }; }, [media, bye]);

  const say = useCallback((s: Omit<Sig, "sid">) => { out.current.push({ ...s, sid: sid.current }); }, []);
  const build = useCallback(() => {
    pc.current?.close(); early.current = [];
    const p = (pc.current = new RTCPeerConnection({ iceServers: ice }));
    stream.current?.getTracks().forEach((t) => p.addTrack(t, stream.current!));
    if (!stream.current?.getVideoTracks().length) p.addTransceiver("video", { direction: "recvonly" });
    p.onicecandidate = (e) => { if (e.candidate) say({ t: "ice", to: peer.current, c: e.candidate.toJSON() }); };
    p.ontrack = (e) => { if (theirs.current) { theirs.current.srcObject = e.streams[0] ?? new MediaStream([e.track]); theirs.current.play().catch(() => {}); } };
    p.onconnectionstatechange = () => { if (pc.current !== p) return; if (p.connectionState === "connected") { setState("live"); setSlow(false); } if (p.connectionState === "failed" || p.connectionState === "disconnected") { setState("lost"); if (lead && p.connectionState === "failed") offer(); } };
    return p;
  }, [ice, lead, say]); // eslint-disable-line react-hooks/exhaustive-deps -- offer and build call each other
  const offer = useCallback(async () => { const p = build(); setState("joining"); await p.setLocalDescription(await p.createOffer()); say({ t: "offer", to: peer.current, sdp: p.localDescription!.toJSON() }); }, [build, say]);
  const take = useCallback(async (s: Sig) => {
    if (s.to && s.to !== sid.current) return; // meant for an earlier tab
    if (s.t === "hello") { const fresh = peer.current !== s.sid; peer.current = s.sid; setTheirCam(s.cam !== false); if (!s.re) say({ t: "hello", re: true, cam: camRef.current }); if (lead && (fresh || stateRef.current === "lost" || stateRef.current === "left")) await offer(); else if (!lead && fresh) setState("joining"); }
    else if (s.t === "offer" && s.sdp) { peer.current = s.sid; const p = build(); setState("joining"); await p.setRemoteDescription(s.sdp); await p.setLocalDescription(await p.createAnswer()); say({ t: "answer", to: s.sid, sdp: p.localDescription!.toJSON() }); }
    else if (s.t === "answer" && s.sdp && pc.current?.signalingState === "have-local-offer") { await pc.current.setRemoteDescription(s.sdp); for (const c of early.current.splice(0)) await pc.current.addIceCandidate(c).catch(() => {}); }
    else if (s.t === "ice" && s.c) { if (pc.current?.remoteDescription) await pc.current.addIceCandidate(s.c).catch(() => {}); else early.current.push(s.c); }
    else if (s.t === "cam") setTheirCam(s.cam !== false);
    else if (s.t === "bye" && s.sid === peer.current) { peer.current = ""; pc.current?.close(); setState("left"); }
  }, [build, lead, offer, say]);
  const beat = useCallback(async () => {
    if (!on.current) return;
    const send = out.current.splice(0);
    try {
      const r = await fetch(`/api/visit/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ since: since.current, send }) });
      if (r.status === 404) { on.current = false; setError("This visit has closed."); return; }
      if (!r.ok) throw new Error(); const j: { last: number; signals: Sig[] } = await r.json(); since.current = j.last;
      for (const s of j.signals) await take(s).catch(() => {});
    } catch { out.current.unshift(...send); }
    if (on.current) timer.current = window.setTimeout(beat, out.current.length ? 60 : stateRef.current === "live" ? 3000 : 900);
  }, [id, take]);
  const join = async () => {
    if (!stream.current && !(await media())) return;
    sid.current = crypto.randomUUID(); peer.current = ""; since.current = -1; on.current = true; setState("waiting"); await beat(); say({ t: "hello", cam: camRef.current }); clearTimeout(timer.current); beat();
  };
  useEffect(() => { if (state !== "joining" && state !== "lost") return; const t = setTimeout(() => setSlow(true), 20_000); return () => clearTimeout(t); }, [state]);
  useEffect(() => { show(); }, [state, show]);
  const toggle = (k: "audio" | "video") => { const v = k === "audio" ? !mic : !cam; stream.current?.getTracks().filter((t) => t.kind === k).forEach((t) => (t.enabled = v)); if (k === "audio") setMic(v); else { setCam(v); if (on.current) say({ t: "cam", cam: v }); } };
  const share = async () => {
    const out = pc.current?.getSenders().find((s) => s.track?.kind === "video"), camera = stream.current?.getVideoTracks()[0]; if (!out) return;
    if (sharing) { await out.replaceTrack(camera ?? null); setSharing(false); return; }
    try { const d = await navigator.mediaDevices.getDisplayMedia({ video: true }), t = d.getVideoTracks()[0]; await out.replaceTrack(t); setSharing(true); say({ t: "cam", cam: true }); t.onended = () => { out.replaceTrack(camera ?? null); setSharing(false); }; } catch { /* they closed the chooser */ }
  };
  const leave = () => { on.current = false; clearTimeout(timer.current); bye(); location.href = back; };
  const inCall = state !== "ready", big = "grid size-14 cursor-pointer place-items-center rounded-full";
  return (
    <section aria-label="Video call" className="overflow-hidden rounded-box bg-deep text-white">
      <div className="relative grid aspect-[3/4] max-h-[70vh] w-full place-items-center sm:aspect-video">
        <video ref={theirs} autoPlay playsInline aria-label={`${other}'s video`} className={`absolute inset-0 size-full object-contain ${state === "live" && theirCam ? "" : "opacity-0"}`} />
        {inCall && (state !== "live" || !theirCam) && <p role="status" className="z-10 max-w-[36ch] p-6 text-center text-lg">{state === "live" ? `${other} has their camera off.` : SAY[state].replace("the other person", other).replace("The other person", other)}</p>}
        <video ref={mine} autoPlay playsInline muted aria-label="Your own video" className={inCall ? `absolute bottom-3 right-3 z-10 aspect-video w-[34%] max-w-[220px] -scale-x-100 rounded-ctl bg-ink object-cover ring-2 ring-white/60 ${cam ? "" : "opacity-30"}` : `absolute inset-0 size-full -scale-x-100 object-contain ${cam ? "" : "opacity-20"}`} />
        {!inCall && !has && !error && <p role="status" className="z-10 p-6 text-center">Allow your camera and microphone to see yourself here.</p>}
      </div>
      {error && <p role="alert" className="bg-alert-tint p-4 text-alert">{error}</p>}
      {slow && state !== "live" && <p role="status" className="bg-sky p-4 text-ink">This is taking longer than usual. Some mobile and office networks block direct video. Try another network{link ? ", or use the other link below" : ", or send a message to arrange a phone call"}.</p>}
      <div className="flex flex-wrap items-center justify-center gap-3 p-4">
        <button type="button" onClick={() => toggle("audio")} aria-pressed={!mic} aria-label={mic ? "Turn microphone off" : "Turn microphone on"} className={`${big} ${mic ? "bg-white/12 hover:bg-white/20" : "bg-white text-ink"}`}>{mic ? <Microphone className="size-6" aria-hidden /> : <MicrophoneSlash className="size-6" aria-hidden />}</button>
        <button type="button" onClick={() => toggle("video")} aria-pressed={!cam} aria-label={cam ? "Turn camera off" : "Turn camera on"} className={`${big} ${cam ? "bg-white/12 hover:bg-white/20" : "bg-white text-ink"}`}>{cam ? <VideoCamera className="size-6" aria-hidden /> : <VideoCameraSlash className="size-6" aria-hidden />}</button>
        {state === "live" && <button type="button" onClick={share} aria-pressed={sharing} aria-label={sharing ? "Stop sharing my screen" : "Share my screen"} className={`${big} hidden sm:grid ${sharing ? "bg-white text-ink" : "bg-white/12 hover:bg-white/20"}`}><Monitor className="size-6" aria-hidden /></button>}
        {inCall ? <button type="button" onClick={leave} aria-label="Leave the visit" className={`${big} bg-alert hover:bg-[#7f1616]`}><PhoneDisconnect weight="fill" className="size-6" aria-hidden /></button> : <button type="button" onClick={join} className="btn bg-sky text-ink hover:bg-white">{error ? "Try again" : "Join the visit"}</button>}
      </div>
      <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 border-t border-white/15 px-4 py-3 text-[15px] text-white/75"><span>The call is encrypted, goes directly between you and {other}, and is not recorded.</span>{link && <a href={link} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline underline-offset-4">Use the other video link</a>}{record && <a href={record} target="_blank" rel="noopener" className="font-semibold text-white underline underline-offset-4">Open the record in a new tab</a>}</div>
    </section>
  );
}
