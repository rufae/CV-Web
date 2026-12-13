import type { Lang } from './types';

export type { Lang };

export interface MetricDef {
  label: string;
  note: string;
}

export interface CaseResult {
  value: string;
  label: string;
  source?: string;
}

export interface CaseStudy {
  id: string;
  type: string;
  title: string;
  /** Nombre corto visible en la constelación (el título largo va al panel). */
  short: string;
  problem: string;
  built: string[];
  results: CaseResult[];
  decisions: string[];
  learnings: string[];
  stack: string[];
  repo?: string;
  demo?: string;
  /** Diagrama de arquitectura del proyecto (si el proyecto tiene uno). */
  diagram?: 'rag' | 'twin' | 'servibot' | 'ragevals';
  /** Pregunta sugerida para el asistente (CTA en la tarjeta). */
  ask?: string;
  featured?: boolean;
  pending?: boolean;
}

export interface OtherRepo {
  name: string;
  description: string;
  language: string;
  url: string;
}

export interface StackGroup {
  title: string;
  daily: string[];
  projects: string[];
}

export interface NowSection {
  title: string;
  workingTitle: string;
  working: { name: string; detail: string }[];
  learningTitle: string;
  learning: string[];
  improving: string;
}

export interface TheoryRow {
  concept: string;
  application: string;
  href: string;
}

export interface SubjectRow {
  name: string;
  detail: string;
}

export interface ExperienceRole {
  title: string;
  tag: string;
  summary: string;
  bullets: string[];
  stack: string[];
}

export interface Dictionary {
  common: {
    skipToContent: string;
    backToTop: string;
    copy: string;
    copied: string;
    downloadCv: string;
    viewProjects: string;
    contact: string;
    pending: string;
    externalLink: string;
    source: string;
    openCase: string;
    closeCase: string;
  };
  header: {
    role: string;
    openMenu: string;
    closeMenu: string;
    menu: string;
    about: string;
    themeToDark: string;
    themeToLight: string;
    language: string;
    nav: {
      projects: string;
      lab: string;
      experience: string;
      education: string;
      stack: string;
      contact: string;
    };
  };
  hero: {
    status: string;
    location: string;
    titleBefore: string;
    titleAccent: string;
    titleAfter: string;
    lead: string;
    ctaTalk: string;
    ctaProjects: string;
    ctaCv: string;
    stackLabel: string;
    consoleTitle: string;
    consoleDisclaimer: string;
    challengeLink: string;
    metricsLabel: string;
  };
  metrics: {
    recall: string;
    refusal: string;
    leaks: string;
    latency: string;
    latencyNote: string;
    dataset: string;
    thresholds: string;
    methodology: string;
    injection: string;
  };
  projects: {
    eyebrow: string;
    title: string;
    lead: string;
    problemLabel: string;
    builtLabel: string;
    resultsLabel: string;
    decisionsLabel: string;
    learningsLabel: string;
    stackLabel: string;
    repo: string;
    demo: string;
    askAssistant: string;
    synthetic: string;
    othersTitle: string;
    githubProfile: string;
    others: OtherRepo[];
    items: CaseStudy[];
  };
  aiLab: {
    eyebrow: string;
    title: string;
    lead: string;
    architectureTitle: string;
    diagramAlt: string;
    /** Etiquetas cortas de los 4 nodos del pipeline 3D (la única explicación del flujo). */
    pipelineNodes: { retrieval: string; guards: string; router: string; response: string };
    /** Estado del router: UN único estado principal derivado de /api/status. */
    router: { primary: string; secondary: string; serving: string; standby: string; offline: string };
    /** Especificaciones tecnicas de la arquitectura desplegada. */
    specs: string[];
    statusTitle: string;
    online: string;
    degraded: string;
    offline: string;
    tier: string;
    lastChecked: string;
    lastKnown: string;
    checking: string;
    p50: string;
    p95: string;
    noData: string;
    nodesTitle: string;
    nodeNames: { tower: string; dell: string };
    nodeStates: { up: string; degraded: string; down: string };
    samples: string;
    evalTitle: string;
    tableMetric: string;
    tableValue: string;
    tableThreshold: string;
    tableStatus: string;
    pass: string;
    fail: string;
    reportFooter: string;
    methodology: string;
    repo: string;
    guardsTitle: string;
    canSeeTitle: string;
    canSeeText: string;
    wontDoTitle: string;
    wontDoText: string;
    challengeTitle: string;
    challengeText: string;
    challengePrompts: [string, string, string];
    detail: string;
    /** Enlace 'ver umbrales' bajo las cifras (los umbrales viven en el panel). */
    showThresholds: string;
  };
  experience: {
    eyebrow: string;
    title: string;
    company: string;
    roles: ExperienceRole[];
  };
  education: {
    eyebrow: string;
    title: string;
    lead: string;
    masterTag: string;
    masterTitle: string;
    masterCenter: string;
    subjectsTitle: string;
    subjects: SubjectRow[];
    tfmTitle: string;
    tfmText: string;
    tfmRepo: string;
    theoryTitle: string;
    theoryIntro: string;
    theoryConcept: string;
    theoryApplication: string;
    theory: TheoryRow[];
    cfgsTitle: string;
    cfgsCenter: string;
    cfgsText: string;
    certificationsTitle: string;
    certifications: string[];
    languagesTitle: string;
    languages: string[];
  };
  stack: {
    eyebrow: string;
    title: string;
    lead: string;
    levels: [string, string];
    /** Etiquetas de los tres anillos, sobre la propia órbita. */
    ringLabels: [string, string, string];
    /** Etiqueta corta del núcleo (cabe en el círculo). */
    core: string;
    /** Botón que abre el panel con el stack completo. */
    full: string;
    evidence: string;
    empty: string;
    groups: StackGroup[];
    now: NowSection;
  };
  about: {
    eyebrow: string;
    title: string;
    paragraph1: string;
    paragraph2: string;
    finalLine: string;
    photoAlt: string;
  };
  contact: {
    eyebrow: string;
    title: string;
    lead: string;
    formTitle: string;
    name: string;
    namePlaceholder: string;
    email: string;
    emailPlaceholder: string;
    message: string;
    messagePlaceholder: string;
    send: string;
    sending: string;
    availabilityTitle: string;
    availabilityText: string;
    linksTitle: string;
    copyEmail: string;
    /** Confirmación de copia al portapapeles. */
    copied: string;
    /** Nota breve de privacidad bajo el botón de enviar. */
    privacyNote: string;
    /** Enlace que abre el panel de privacidad. */
    moreInfo: string;
    /** Dirección de contacto (se ensambla en cliente: nunca en el HTML). */
    emailAddress: string;
    sent: string;
    validationName: string;
    validationEmail: string;
    validationMessage: string;
    error: string;
    rateLimited: string;
    dailyBudget: string;
  };
  privacy: {
    title: string;
    intro: string;
    blocks: { title: string; text: string }[];
    noThirdParties: string;
    rightsTitle: string;
    rightsText: string;
  };
  footer: {
    tagline: string;
    about: string;
    linksTitle: string;
    followTitle: string;
    builtWith: string;
    selfHosted: string;
  };
  chat: {
    title: string;
    disclaimer: string;
    starters: [string, string, string, string, string];
    startersLabel: string;
    inputPlaceholder: string;
    send: string;
    stop: string;
    copy: string;
    useful: string;
    notUseful: string;
    newConversation: string;
    close: string;
    open: string;
    retry: string;
    /** Aviso cuando el modelo tarda más de lo esperado (presupuesto 72 s). */
    slow: string;
    /** Latencia alta: sin primer token a los 10 s. */
    loading: string;
    /** Etiqueta accesible del recorrido de la consulta por el pipeline. */
    journey: string;
    limit: string;
    limitRetry: string;
    offline: string;
    degraded: string;
    refused: string;
    contact: string;
    sources: string;
    empty: string;
    teaser: string;
    providerTooltip: string;
    providerGpu: string;
    providerCpu: string;
  };
  journey: {
    scene0: { title: string; lead: string };
    scene0Eyebrow: string;
    scene1: { title: string; lead: string };
    scene2: { title: string; lead: string };
    scene3: { title: string; lead: string };
    scene4: { title: string; lead: string };
    scene5: { title: string; lead: string };
    /** Nombres cortos de las 6 escenas (marcadores y progreso). */
    sceneNames: [string, string, string, string, string, string];
    /** Etiqueta del nav de marcadores de escena. */
    scenesLabel: string;
    talk: string;
    viewSimple: string;
    viewFull: string;
  };
}
