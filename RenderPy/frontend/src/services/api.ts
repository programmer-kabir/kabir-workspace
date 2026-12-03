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
  error?: string;
}

export interface IconFactoryScriptResult {
  success: boolean;
  script_path?: string;
  code?: string;
  metadata?: ScriptMetadata;
  ai_metadata?: AiDirectorResult;
  error?: string;
}

const API_BASE = '/api';

async function safeJsonFetch<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  try {
    const data = JSON.parse(text);
    return data as T;
  } catch {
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

  async cancel_render(): Promise<{ success: boolean; message: string }> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.cancel_render();
    }
    try {
      return await safeJsonFetch<{ success: boolean; message: string }>(`${API_BASE}/render/cancel`, { method: 'POST' });
    } catch (err: any) {
      return { success: false, message: err?.message || 'Cancel failed' };
    }
  }

  async reset_render(): Promise<{ success: boolean }> {
    try {
      return await safeJsonFetch<{ success: boolean }>(`${API_BASE}/render/reset`, { method: 'POST' });
    } catch {
      return { success: false };
    }
  }

  getRenderedVideoUrl(path: string, download = false): string {
    const params = new URLSearchParams({ path, download: download ? '1' : '0' });
    return `${API_BASE}/rendered-video?${params.toString()}`;
  }

  async get_render_status(): Promise<Record<string, any>> {
    if (this.hasPyWebView) {
      return window.pywebview!.api.get_render_status();
    }
    try {
      return await safeJsonFetch<Record<string, any>>(`${API_BASE}/render/status`);
    } catch (err: any) {
      return { running: false, error: err?.message || 'Unable to fetch render status.' };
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

  async get_ai_status(): Promise<{
    ready: boolean;
    models: string[];
    available_models?: Array<{ id: string; name: string; tag: string; desc: string }>;
    masked_key?: string;
  }> {
    try {
      return await safeJsonFetch(`${API_BASE}/ai/status`);
    } catch {
      return { ready: false, models: [] };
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
  }): Promise<{
    success: boolean;
    filename?: string;
    script_path?: string;
    code?: string;
    model_used?: string;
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
  }): Promise<{
    success: boolean;
    script_path?: string;
    code?: string;
    metadata?: ScriptMetadata;
    elements_count?: number;
    palette?: string[];
    viewBox?: number[];
    model_used?: string;
    preset?: string;
    choreography_summary?: string;
    qa_report?: {
      passed: boolean;
      healed: boolean;
      motion_score: number;
      issues: string[];
    };
    error?: string;
  }> {
    try {
      return await safeJsonFetch(`${API_BASE}/svg/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch (e: any) {
      return { success: false, error: e?.message || 'Failed to connect to SVG generator endpoint.' };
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
}

export const studioApi = new StudioApiService();
