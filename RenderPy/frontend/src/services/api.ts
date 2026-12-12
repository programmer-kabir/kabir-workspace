import {
  PreviewFrameResponse,
  PreviewVideoResponse,
  PyWebViewAPI,
  RenderStartResponse,
  ScriptMetadata,
  SystemInfo,
} from '../types/pywebview';

export interface SampleScript {
  filename: string;
  path: string;
}

export interface RiggedLayer {
  index: number;
  tag: string;
  id?: string;
  role: 'primary' | 'cutout';
  fill?: string;
  stroke?: string;
  estimated_area?: number;
  bbox?: [number, number, number, number];
}

export interface RiggedSvgData {
  success: boolean;
  viewBox: number[];
  width: number;
  height: number;
  primary_color: string;
  cutout_color: string;
  palette: string[];
  layers: RiggedLayer[];
  primary_layer_count: number;
  cutout_layer_count: number;
  total_layers: number;
  error?: string;
}

export interface AiDirectorResult {
  success: boolean;
  detectedTitle?: string;
  detectedNiche?: string;
  motionConcept?: string;
  primaryColorHex?: string;
  secondaryColorHex?: string;
  layerRoles?: Array<{ id: string; role: 'primary' | 'cutout' }>;
  customCss?: string;
  shutterstockTitle?: string;
  shutterstockKeywords?: string[];
  recommendedPreset?: string;
  shutterstock_title?: string;
  keywords?: string[];
  recommended_preset?: string;
  motion_description?: string;
  suggested_primary_color?: string;
  suggested_cutout_color?: string;
  model_used?: string;
  requested_model?: string;
  fallback_used?: boolean;
  fallback_reason?: string;
  warning?: string;
  error?: string;
}

export interface IconFactoryScriptResult {
  success: boolean;
  script_path?: string;
  code?: string;
  metadata?: ScriptMetadata;
  ai_metadata?: AiDirectorResult;
  model_used?: string;
  requested_model?: string;
  fallback_used?: boolean;
  fallback_reason?: string;
  error?: string;
}

export interface ChoreoGestureSpec {
  kind: string;
  amp?: number;
  freq?: number;
  phase?: number;
  delay?: number;
  direction?: string;
  start_u?: number;
  end_u?: number;
  hold_until?: number;
  min_frac?: number;
  max_frac?: number;
  dur_u?: number;
  clip_from?: number;
}

export interface ChoreoLayerGroup {
  name: string;
  label: string;
  role: string;
  parent_group?: string | null;
  color_hex: string;
  elements_count: number;
  visible?: boolean;
  grounded: boolean;
  shadow: boolean;
  halo_ripple: boolean;
  enter_delay: number;
  enter_dur: number;
  enter_from: 'none' | 'zoom' | 'left' | 'right' | 'top' | 'bottom' | string;
  hover_idx: number;
  hover_lift: number;
  bob_y: number;
  levitate_y: number;
  tilt_rot: number;
  spin_cycles: number;
  sway_x: number;
  breath: number;
  phase?: number;
  gestures: Record<string, ChoreoGestureSpec>;
}

export interface ChoreoFlowLink {
  from: string;
  to: string;
  color_hex: string;
  speed: number;
}

export interface CameraMotionConfig {
  zoom_amp: number;
  pan_x: number;
  pan_y: number;
}

export interface ChoreographyPlan {
  duration: number;
  scene_summary: string;
  background: {
    top_hex: string;
    bottom_hex: string;
  };
  camera_motion: CameraMotionConfig;
  card_wave_order: 'off' | 'left_to_right' | 'right_to_left' | 'center_out' | 'simultaneous' | string;
  exit_fade?: boolean;
  flow_links: ChoreoFlowLink[];
  groups: ChoreoLayerGroup[];
}

export interface StageSpriteAsset {
  png_b64: string;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  px_w: number;
  px_h: number;
}

export interface StageDrawSlot {
  kind: 'static' | 'elem' | 'particle' | string;
  elem_i?: number;
  p_idx?: number;
  sprite_id: string;
  is_shadow_caster?: boolean;
  bbox?: number[];
  center?: number[];
  rgb?: number[];
  clip_sprite_id?: string | null;
  clip_bbox?: number[];
  burst_sprite_id?: string | null;
}

export interface StageGroupMeta {
  bbox: number[];
  pivot: number[];
  thumb_b64: string;
  halo_bbox: number[];
  halo_rgb: number[];
  draw_slots: StageDrawSlot[];
}

export interface StageBundle {
  fit_viewBox: number[];
  group_order: string[];
  groups: Record<string, StageGroupMeta>;
  sprites: Record<string, StageSpriteAsset>;
}

export interface SvgGenerationResponse {
  success: boolean;
  script_path?: string;
  code?: string;
  metadata?: ScriptMetadata;
  elements_count?: number;
  palette?: string[];
  viewBox?: number[];
  model_used?: string;
  requested_model?: string;
  fallback_used?: boolean;
  fallback_reason?: string;
  preset?: string;
  choreography_summary?: string;
  choreography_plan?: ChoreographyPlan;
  stage_bundle?: StageBundle | null;
  qa_report?: {
    passed: boolean;
    healed: boolean;
    motion_score: number;
    issues: string[];
    qa_model_used?: string | null;
  };
  error?: string;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  created_at: string;
}

export interface VideoRecord {
  id: string;
  user_id: string;
  title: string;
  source_mode: 'svg' | 'ai' | 'script' | string;
  rel_path: string;
  format: 'mp4' | 'webm' | 'mov' | 'gif' | 'png_zip' | string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  file_size_bytes: number;
  has_project_data: boolean;
  stream_url: string;
  download_url: string;
  created_at: string;
  updated_at: string;
}

export interface VideoDetailRecord extends VideoRecord {
  svg_content?: string | null;
  choreography_plan?: ChoreographyPlan | null;
  script_code?: string | null;
}

export interface StockBundleMeta {
  video_id: string;
  title?: string;
  keywords?: string;
  category?: string;
  backdrop?: string;
}

export interface VideoListResponse {
  success: boolean;
  videos: VideoRecord[];
  total: number;
  limit: number;
  offset: number;
  error?: string;
}

export interface AgentAction {
  type:
    | 'patch_choreography'
    | 'generate_svg_choreography'
    | 'update_script'
    | 'fix_script'
    | 'set_specs'
    | 'update_icon_style'
    | 'update_icon_seo'
    | 'create_svg_asset'
    | 'switch_mode'
    | 'start_render';
  requires_confirmation?: boolean;
  payload: Record<string, any>;
}

export interface AgentChatMessage {
  id: string;
  thread_id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: string[];
  actions?: AgentAction[];
  created_at: string;
}

export interface AgentThreadSummary {
  thread_id: string;
  message_count: number;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface SavedIconRecord {
  id: string;
  user_id?: string;
  name: string;
  niche: string;
  svg_content: string;
  primary_color: string;
  secondary_color: string;
  bg_mode: 'white' | 'dark' | 'chroma' | 'alpha';
  preset: 'ai-custom' | 'stagger-pop' | 'heartbeat' | 'float-tilt' | 'stroke-draw';
  speed: number;
  resolution: '1080p' | '4k';
  ai_concept: string;
  ai_custom_css: string;
  seo_title: string;
  seo_keywords: string;
  source?: string;
  created_at?: string;
  updated_at?: string;
}

export interface WorkspaceStateSnapshot {
  active_mode?: 'ai' | 'svg' | 'icon_animator' | 'script';
  icon_lab?: {
    queue: Array<{
      id: string;
      name: string;
      niche: string;
      rawSvg: string;
      primaryColor: string;
      secondaryColor: string;
      aiConcept: string;
      aiCustomCss: string;
      aiSeoTitle: string;
      aiSeoKeywords: string;
      seoLocked?: boolean;
      source?: string;
    }>;
    activeItemId?: string | null;
    bgMode?: 'white' | 'dark' | 'chroma' | 'alpha';
    preset?: 'ai-custom' | 'stagger-pop' | 'heartbeat' | 'float-tilt' | 'stroke-draw';
    speed?: number;
    resolution?: '1080p' | '4k';
    autoAi?: boolean;
    stylePrompt?: string;
  };
  unified_studio?: {
    prompt?: string;
    selectedModel?: string;
    strictModel?: boolean;
    duration?: number;
    width?: number;
    height?: number;
    selectedRatio?: string;
    customDims?: boolean;
    fps?: number;
    format?: string;
    transparentBg?: boolean;
    audioTrack?: { path: string; filename: string; size_bytes?: number } | null;
    preset?: string;
    svgContent?: string;
    svgFileName?: string;
    svgCustomPrompt?: string;
    svgChoreographyPlan?: ChoreographyPlan | null;
    originalChoreoPlan?: ChoreographyPlan | null;
    aiScriptPath?: string | null;
    customScriptPath?: string | null;
    userScriptSourceKey?: string;
  };
  updated_at?: string;
}

export interface KeyModelQuotaStat {
  model: string;
  requests_ok: number;
  requests_err: number;
  daily_limit: number | null;
  limit_verified: boolean;
  remaining_est: number | null;
  last_status: number;
  cooldown_active: boolean;
  reset_at: string;
  reset_in_seconds: number;
  reset_in_text: string;
  last_error: string;
  updated_at: string;
}

export interface ApiPoolUsageSummary {
  quota_day: string;
  focus_model: string;
  next_reset_at: string;
  next_reset_in_seconds: number;
  next_reset_in_text: string;
  total_requests_today: number;
  focus_working: number;
  focus_exhausted: number;
  focus_blocked: number;
  focus_untested: number;
  focus_remaining_est: number | null;
  focus_daily_limit: number | null;
  shared_bucket_suspected: boolean;
}

export interface UserApiKeyItem {
  id: string;
  label: string;
  masked_key: string;
  created_at: string;
  key_hash?: string;
  requests_today?: number;
  focus_usage?: KeyModelQuotaStat | null;
  models_usage?: Record<string, KeyModelQuotaStat>;
}

export interface AiStatusResponse {
  success?: boolean;
  ready: boolean;
  source?: 'custom' | 'server_env' | 'none';
  active_keys_count?: number;
  custom_keys_count?: number;
  server_keys_count?: number;
  min_required?: number;
  masked_key?: string;
  keys?: UserApiKeyItem[];
  env_keys?: UserApiKeyItem[];
  pool_summary?: ApiPoolUsageSummary;
  known_limits?: Record<string, number | null>;
  probe?: {
    probed_keys: number;
    probed_models: string[];
    ok_count: number;
    quota_count: number;
    error_count: number;
  };
  models: string[];
  available_models?: Array<{ id: string; name: string; tag: string; desc: string; free_rpd_hint?: number | null }>;
  error?: string;
}

export interface AeStatusResponse {
  success: boolean;
  installed: boolean;
  version?: string | null;
  aep_supported: boolean;
  disabled?: boolean;
  error?: string;
}

const API_BASE = '/api';

async function fetchBlobDownload(
  url: string,
  body: unknown,
  fallbackFilename: string,
  fallbackError: string
): Promise<{ success: boolean; blob?: Blob; filename?: string; error?: string; code?: string }> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      try {
        const j = JSON.parse(text);
        return {
          success: false,
          error: j?.error || `${fallbackError} (${res.status})`,
          code: j?.code,
        };
      } catch {
        return { success: false, error: text.slice(0, 140) || `${fallbackError} (${res.status})` };
      }
    }
    const blob = await res.blob();
    const disp = res.headers.get('Content-Disposition') || '';
    const m = disp.match(/filename="([^"]+)"/i);
    return { success: true, blob, filename: m?.[1] || fallbackFilename };
  } catch (e: any) {
    return { success: false, error: e?.message || `Network error: ${fallbackError}.` };
  }
}

async function safeJsonFetch<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
  });
  const text = await res.text();
  try {
    const data = JSON.parse(text);
    if (res.status === 401 && data?.code === 'AUTH_REQUIRED') {
      window.dispatchEvent(new CustomEvent('renderpy:auth-expired'));
    }
    return data as T;
  } catch {
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('renderpy:auth-expired'));
    }
    if (!res.ok) {
      throw new Error(`Server error (${res.status}): ${text.slice(0, 140)}`);
    }
    throw new Error(`Invalid JSON from server: ${text.slice(0, 140)}`);
  }
}

class StudioApiService implements PyWebViewAPI {
  public get hasPyWebView(): boolean {
    return !!window.pywebview?.api;
  }

  async select_script_dialog(): Promise<string | null> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.select_script_dialog();
    }
    return null;
  }

  async upload_script(filename: string, content: string): Promise<ScriptMetadata> {
    return safeJsonFetch<ScriptMetadata>(`${API_BASE}/upload-script`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, content }),
    });
  }

  async upload_audio(file: File): Promise<{
    success: boolean;
    audio_path?: string;
    filename?: string;
    size_bytes?: number;
    error?: string;
  }> {
    try {
      const form = new FormData();
      form.append('audio', file);
      return await safeJsonFetch(`${API_BASE}/upload-audio`, {
        method: 'POST',
        body: form,
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Audio upload failed.' };
    }
  }

  async read_script_source(script_path: string): Promise<{
    success: boolean;
    script_path?: string;
    filename?: string;
    code?: string;
    error?: string;
  }> {
    try {
      return await safeJsonFetch(`${API_BASE}/script/read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script_path }),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to read script source.' };
    }
  }

  async save_script_source(params: {
    filename: string;
    content: string;
    width?: number;
    height?: number;
    fps?: number;
    duration?: number;
  }): Promise<ScriptMetadata> {
    try {
      return await safeJsonFetch<ScriptMetadata>(`${API_BASE}/script/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to save script.' };
    }
  }

  async select_audio_dialog(): Promise<string | null> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.select_audio_dialog();
    }
    return null;
  }

  async select_output_dialog(default_name?: string): Promise<string | null> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.select_output_dialog(default_name);
    }
    return null;
  }

  async get_system_info(): Promise<SystemInfo> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.get_system_info();
    }
    return safeJsonFetch<SystemInfo>(`${API_BASE}/system-info`);
  }

  async get_sample_scripts(): Promise<SampleScript[]> {
    try {
      const data = await safeJsonFetch<{ samples?: SampleScript[] }>(`${API_BASE}/sample-scripts`);
      return data.samples || [];
    } catch {
      return [];
    }
  }

  async inspect_script(
    script_path: string,
    width?: number,
    height?: number,
    fps?: number,
    duration?: number
  ): Promise<ScriptMetadata> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.inspect_script(script_path, width, height, fps, duration);
    }
    return safeJsonFetch<ScriptMetadata>(`${API_BASE}/inspect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ script_path, width, height, fps, duration }),
    });
  }

  async render_preview_frame(
    script_path: string,
    timestamp: number,
    max_width: number = 1280
  ): Promise<PreviewFrameResponse> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.render_preview_frame(script_path, timestamp, max_width);
    }
    return safeJsonFetch<PreviewFrameResponse>(`${API_BASE}/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ script_path, timestamp, max_width }),
    });
  }

  async render_preview_video(
    script_path: string,
    max_width: number = 640
  ): Promise<PreviewVideoResponse> {
    return safeJsonFetch<PreviewVideoResponse>(`${API_BASE}/preview-video`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ script_path, max_width }),
    });
  }

  async start_render(options: Record<string, any>): Promise<RenderStartResponse> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.start_render(options);
    }
    try {
      return await safeJsonFetch<RenderStartResponse>(`${API_BASE}/render/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(options),
      });
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to communicate with render server' };
    }
  }

  async cancel_render(job_id?: string): Promise<{ success: boolean; message: string }> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.cancel_render();
    }
    try {
      return await safeJsonFetch<{ success: boolean; message: string }>(`${API_BASE}/render/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(job_id ? { job_id } : {}),
      });
    } catch (err: any) {
      return { success: false, message: err?.message || 'Cancel failed' };
    }
  }

  async reset_render(job_id?: string): Promise<{ success: boolean }> {
    try {
      return await safeJsonFetch<{ success: boolean }>(`${API_BASE}/render/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(job_id ? { job_id } : {}),
      });
    } catch {
      return { success: false };
    }
  }

  getRenderedVideoUrl(
    path: string,
    download = false,
    cacheKey?: string | number,
    videoId?: string | null
  ): string {
    if (videoId) {
      const params = new URLSearchParams();
      if (download) params.set('download', '1');
      if (cacheKey !== undefined) params.set('v', String(cacheKey));
      const qs = params.toString();
      return `${API_BASE}/videos/${encodeURIComponent(videoId)}/stream${qs ? `?${qs}` : ''}`;
    }
    const params = new URLSearchParams({ path, download: download ? '1' : '0' });
    if (cacheKey !== undefined) {
      params.set('v', String(cacheKey));
    }
    return `${API_BASE}/rendered-video?${params.toString()}`;
  }

  private notifiedJobIds = new Set<string>();

  async get_render_status(job_id?: string): Promise<Record<string, any>> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.get_render_status();
    }
    try {
      const url = job_id
        ? `${API_BASE}/render/status?job_id=${encodeURIComponent(job_id)}`
        : `${API_BASE}/render/status`;
      const res = await safeJsonFetch<Record<string, any>>(url);
      if (!res.running && res.status === 'completed' && res.job_id && !this.notifiedJobIds.has(res.job_id)) {
        this.notifiedJobIds.add(res.job_id);
        window.dispatchEvent(new CustomEvent('renderpy:video-saved', { detail: res }));
      }
      return res;
    } catch (err: any) {
      return { running: false, error: err?.message || 'Unable to fetch render status.' };
    }
  }

  // ── Authentication & Personal Video History ────────────────────────────────

  async getMe(): Promise<{ authenticated: boolean; user: AuthUser | null }> {
    try {
      return await safeJsonFetch<{ authenticated: boolean; user: AuthUser | null }>(`${API_BASE}/auth/me`);
    } catch {
      return { authenticated: false, user: null };
    }
  }

  async login(params: { identifier: string; password: string }): Promise<{
    success: boolean;
    user?: AuthUser;
    error?: string;
  }> {
    try {
      return await safeJsonFetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Login request failed.' };
    }
  }

  async register(params: { username: string; email: string; password: string }): Promise<{
    success: boolean;
    user?: AuthUser;
    error?: string;
  }> {
    try {
      return await safeJsonFetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Registration request failed.' };
    }
  }

  async logout(): Promise<{ success: boolean }> {
    try {
      return await safeJsonFetch(`${API_BASE}/auth/logout`, { method: 'POST' });
    } catch {
      return { success: false };
    }
  }

  async listVideos(params?: {
    q?: string;
    mode?: string;
    limit?: number;
    offset?: number;
  }): Promise<VideoListResponse> {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.mode) qs.set('mode', params.mode);
    if (params?.limit !== undefined) qs.set('limit', String(params.limit));
    if (params?.offset !== undefined) qs.set('offset', String(params.offset));
    const queryStr = qs.toString();
    try {
      return await safeJsonFetch<VideoListResponse>(`${API_BASE}/videos${queryStr ? `?${queryStr}` : ''}`);
    } catch (e: any) {
      return {
        success: false,
        videos: [],
        total: 0,
        limit: 50,
        offset: 0,
        error: e?.message || 'Failed to load videos.',
      };
    }
  }

  async getVideo(videoId: string): Promise<{ success: boolean; video?: VideoDetailRecord; error?: string }> {
    try {
      return await safeJsonFetch(`${API_BASE}/videos/${encodeURIComponent(videoId)}`);
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to load video details.' };
    }
  }

  async renameVideo(
    videoId: string,
    title: string
  ): Promise<{ success: boolean; video?: VideoRecord; error?: string }> {
    try {
      return await safeJsonFetch(`${API_BASE}/videos/${encodeURIComponent(videoId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to rename video.' };
    }
  }

  async deleteVideo(videoId: string): Promise<{ success: boolean; error?: string }> {
    try {
      return await safeJsonFetch(`${API_BASE}/videos/${encodeURIComponent(videoId)}`, {
        method: 'DELETE',
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to delete video.' };
    }
  }

  async bulkDeleteVideos(videoIds: string[]): Promise<{
    success: boolean;
    deleted_ids?: string[];
    deleted_count?: number;
    error?: string;
  }> {
    try {
      return await safeJsonFetch(`${API_BASE}/videos/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ video_ids: videoIds }),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to delete selected videos.' };
    }
  }

  // ── Interactive AI Agent Copilot ──────────────────────────────────────────

  async sendAgentChat(params: {
    thread_id: string;
    message: string;
    context: Record<string, any>;
    strict_model?: boolean;
  }): Promise<{
    success: boolean;
    thread_id?: string;
    model_used?: string;
    requested_model?: string;
    fallback_used?: boolean;
    fallback_reason?: string;
    user_message?: AgentChatMessage;
    assistant_message?: AgentChatMessage;
    error?: string;
  }> {
    try {
      return await safeJsonFetch(`${API_BASE}/agent/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to communicate with AI Agent.' };
    }
  }

  async listAgentThreads(): Promise<{ success: boolean; threads: AgentThreadSummary[]; error?: string }> {
    try {
      return await safeJsonFetch(`${API_BASE}/agent/threads`);
    } catch (e: any) {
      return { success: false, threads: [], error: e?.message || 'Failed to fetch chat threads.' };
    }
  }

  async listAgentMessages(threadId: string): Promise<{
    success: boolean;
    messages: AgentChatMessage[];
    error?: string;
  }> {
    try {
      return await safeJsonFetch(
        `${API_BASE}/agent/messages?thread_id=${encodeURIComponent(threadId)}`
      );
    } catch (e: any) {
      return { success: false, messages: [], error: e?.message || 'Failed to fetch messages.' };
    }
  }

  async deleteAgentThread(threadId: string): Promise<{ success: boolean }> {
    try {
      return await safeJsonFetch(`${API_BASE}/agent/threads/${encodeURIComponent(threadId)}`, {
        method: 'DELETE',
      });
    } catch {
      return { success: false };
    }
  }

  // ── Per-User Workspace & Saved Icon History ───────────────────────────────

  async getWorkspaceState(): Promise<{ success: boolean; state: WorkspaceStateSnapshot | null }> {
    try {
      return await safeJsonFetch(`${API_BASE}/workspace/state`);
    } catch {
      return { success: false, state: null };
    }
  }

  async saveWorkspaceState(
    patch: WorkspaceStateSnapshot,
    keepalive = false
  ): Promise<{ success: boolean; state?: WorkspaceStateSnapshot }> {
    try {
      return await safeJsonFetch(`${API_BASE}/workspace/state`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
        keepalive,
      });
    } catch {
      return { success: false };
    }
  }

  async listIconHistory(): Promise<{ success: boolean; icons: SavedIconRecord[] }> {
    try {
      return await safeJsonFetch(`${API_BASE}/icons/history`);
    } catch {
      return { success: false, icons: [] };
    }
  }

  async upsertIconHistory(
    icon: Partial<SavedIconRecord> & { svg_content: string }
  ): Promise<{ success: boolean; icon?: SavedIconRecord }> {
    try {
      return await safeJsonFetch(`${API_BASE}/icons/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(icon),
      });
    } catch {
      return { success: false };
    }
  }

  async deleteIconHistory(iconId: string): Promise<{ success: boolean; deleted?: boolean }> {
    try {
      return await safeJsonFetch(`${API_BASE}/icons/history/${encodeURIComponent(iconId)}`, {
        method: 'DELETE',
      });
    } catch {
      return { success: false };
    }
  }

  async open_output_folder(target_path: string): Promise<boolean> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.open_output_folder(target_path);
    }
    try {
      const data = await safeJsonFetch<{ success?: boolean }>(`${API_BASE}/open-folder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: target_path }),
      });
      return !!data.success;
    } catch {
      return false;
    }
  }

  async get_ai_status(model?: string): Promise<AiStatusResponse> {
    try {
      const qs = model ? `?model=${encodeURIComponent(model)}` : '';
      return await safeJsonFetch<AiStatusResponse>(`${API_BASE}/ai/status${qs}`);
    } catch {
      return { ready: false, models: [], keys: [], active_keys_count: 0, custom_keys_count: 0 };
    }
  }

  async list_ai_keys(model?: string): Promise<AiStatusResponse> {
    try {
      const qs = model ? `?model=${encodeURIComponent(model)}` : '';
      return await safeJsonFetch<AiStatusResponse>(`${API_BASE}/ai/keys${qs}`);
    } catch (e: any) {
      return {
        success: false,
        ready: false,
        models: [],
        keys: [],
        error: e?.message || 'Failed to load API keys.',
      };
    }
  }

  async check_ai_keys(params?: { model?: string; models?: string[] }): Promise<AiStatusResponse> {
    try {
      return await safeJsonFetch<AiStatusResponse>(`${API_BASE}/ai/keys/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params || {}),
      });
    } catch (e: any) {
      return {
        success: false,
        ready: false,
        models: [],
        keys: [],
        error: e?.message || 'Failed to check API key limits.',
      };
    }
  }

  async save_ai_keys(params: {
    keys?: Array<{ api_key: string; label?: string }>;
    raw_text?: string;
    mode?: 'append' | 'replace';
  }): Promise<AiStatusResponse> {
    try {
      return await safeJsonFetch<AiStatusResponse>(`${API_BASE}/ai/keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return {
        success: false,
        ready: false,
        models: [],
        error: e?.message || 'Failed to save API keys.',
      };
    }
  }

  async delete_ai_key(keyId: string): Promise<AiStatusResponse> {
    try {
      return await safeJsonFetch<AiStatusResponse>(
        `${API_BASE}/ai/keys/${encodeURIComponent(keyId)}`,
        { method: 'DELETE' }
      );
    } catch (e: any) {
      return {
        success: false,
        ready: false,
        models: [],
        error: e?.message || 'Failed to delete API key.',
      };
    }
  }

  async clear_ai_keys(): Promise<AiStatusResponse> {
    try {
      return await safeJsonFetch<AiStatusResponse>(`${API_BASE}/ai/keys`, {
        method: 'DELETE',
      });
    } catch (e: any) {
      return {
        success: false,
        ready: false,
        models: [],
        error: e?.message || 'Failed to clear custom API keys.',
      };
    }
  }

  async generate_ai_script(params: {
    prompt: string;
    duration?: number;
    width?: number;
    height?: number;
    fps?: number;
    api_key?: string;
    model?: string;
    strict_model?: boolean;
  }): Promise<{
    success: boolean;
    filename?: string;
    script_path?: string;
    code?: string;
    model_used?: string;
    requested_model?: string;
    fallback_used?: boolean;
    fallback_reason?: string;
    inspection?: ScriptMetadata;
    error?: string;
  }> {
    try {
      return await safeJsonFetch(`${API_BASE}/ai/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to connect to AI generator endpoint.' };
    }
  }

  async parse_svg(svg_content: string): Promise<{
    success: boolean;
    viewBox?: number[];
    elements_count?: number;
    total_path_length?: number;
    palette?: string[];
    error?: string;
  }> {
    try {
      return await safeJsonFetch(`${API_BASE}/svg/parse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ svg_content }),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to connect to SVG parse endpoint.' };
    }
  }

  async generate_svg_animation(params: {
    svg_content: string;
    preset?: string;
    prompt?: string;
    duration?: number;
    width?: number;
    height?: number;
    fps?: number;
    api_key?: string;
    model?: string;
    strict_model?: boolean;
  }): Promise<SvgGenerationResponse> {
    try {
      return await safeJsonFetch<SvgGenerationResponse>(`${API_BASE}/svg/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to connect to SVG generator endpoint.' };
    }
  }

  async recompile_svg_animation(params: {
    svg_content: string;
    choreography_plan: ChoreographyPlan;
    duration?: number;
    width?: number;
    height?: number;
    fps?: number;
  }): Promise<SvgGenerationResponse> {
    try {
      return await safeJsonFetch<SvgGenerationResponse>(`${API_BASE}/svg/recompile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to connect to SVG recompile endpoint.' };
    }
  }

  // â”€â”€ Icon Animator (Microstock Factory) â”€â”€
  async rig_icon(svg_content: string): Promise<RiggedSvgData> {
    try {
      return await safeJsonFetch<RiggedSvgData>(`${API_BASE}/icon-factory/rig`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ svg_content }),
      });
    } catch (e: any) {
      return {
        success: false,
        viewBox: [0, 0, 512, 512],
        width: 512,
        height: 512,
        primary_color: '#3b82f6',
        cutout_color: '#ffffff',
        palette: [],
        layers: [],
        primary_layer_count: 0,
        cutout_layer_count: 0,
        total_layers: 0,
        error: e?.message || 'Failed to rig SVG document.',
      };
    }
  }

  async ai_direct_icon(params: {
    svg_content: string;
    name_hint?: string;
    user_direction?: string;
    model?: string;
    strict_model?: boolean;
  }): Promise<AiDirectorResult> {
    try {
      return await safeJsonFetch<AiDirectorResult>(`${API_BASE}/icon-factory/ai-direct`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'AI Director request failed.' };
    }
  }

  async generate_icon_factory_script(params: {
    svg_content: string;
    preset?: string;
    backdrop?: string;
    primary_color?: string;
    secondary_color?: string;
    duration?: number;
    width?: number;
    height?: number;
    fps?: number;
    name_hint?: string;
    model?: string;
    strict_model?: boolean;
    speed?: number;
  }): Promise<IconFactoryScriptResult> {
    try {
      return await safeJsonFetch<IconFactoryScriptResult>(`${API_BASE}/icon-factory/generate-script`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to generate Icon Factory animation.' };
    }
  }

  async download_stock_bundle(params: {
    video_ids: string[];
    pack_name: string;
    metadata?: StockBundleMeta[];
  }): Promise<{ success: boolean; blob?: Blob; filename?: string; error?: string }> {
    return fetchBlobDownload(
      `${API_BASE}/videos/bundle`,
      params,
      `${params.pack_name || 'renderpy_stock_pack'}.zip`,
      'Bundle failed'
    );
  }

  async get_ae_status(): Promise<AeStatusResponse> {
    try {
      return await safeJsonFetch<AeStatusResponse>(`${API_BASE}/ae/status`, {
        method: 'GET',
      });
    } catch (e: any) {
      return {
        success: false,
        installed: false,
        version: null,
        aep_supported: false,
        error: e?.message || 'Failed to detect After Effects status.',
      };
    }
  }

  async export_after_effects_jsx(params: {
    svg_content: string;
    choreography_plan?: ChoreographyPlan | null;
    width?: number;
    height?: number;
    fps?: number;
    duration?: number;
    project_name?: string;
    target_format?: 'jsx' | 'aep';
    allow_local_ae_exec?: boolean;
    separate_layers?: boolean;
  }): Promise<{ success: boolean; blob?: Blob; filename?: string; error?: string; code?: string }> {
    const stem = (params.project_name || 'renderpy_svg_motion').replace(/[^a-zA-Z0-9._-]+/g, '_');
    const extSuffix = params.target_format === 'aep' ? '.aep' : '_ae.jsx';
    return fetchBlobDownload(
      `${API_BASE}/svg/export-ae`,
      params,
      `${stem}${extSuffix}`,
      'After Effects export failed'
    );
  }
}

export const studioApi = new StudioApiService();

export function triggerBrowserBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
