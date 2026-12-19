import { useEffect, useState, useRef } from 'react'
import {
  Activity, ArrowRight, BarChart3, Bell, Bot,
  ChevronDown, ChevronRight, Command, FileText, Play, Save, Rocket, Settings2, Home, Move, Maximize2, Minimize2,
  LayoutDashboard, MessageCircle, Plus, Search,
  Settings, Workflow, ListChecks, MessageSquareText,
  X, CheckCircle2, AlertCircle, ShieldCheck, Moon, Sun, Pencil,
  Users, Blocks, SlidersHorizontal, QrCode, Trash2, PanelLeftClose, PanelLeftOpen, UploadCloud
} from 'lucide-react'
import './App.css'

type Section = 'Visão geral' | 'Typebot' | 'Fluxos' | 'Comandos' | 'Templates' | 'Mensagens prontas' | 'WhatsApp' | 'Configurações'
const READY_CATEGORY = 'Mensagem pronta'
const sectionLabel:Record<Section,string> = {'Visão geral':'Visão geral',Typebot:'Typebot',Fluxos:'Fluxos',Comandos:'Comandos',Templates:'Templates','Mensagens prontas':'Mensagens prontas',WhatsApp:'WhatsApp','Configurações':'Configurações'}
type BotCommand = {id:number|string;cmd:string;title:string;desc:string;status:boolean;trigger:string;responseTime:string;image?:string;targetGroups?:string[]}
const nav: {name: Section; icon: typeof LayoutDashboard}[] = [
  {name:'Visão geral',icon:LayoutDashboard},
  {name:'Typebot',icon:Workflow},
  {name:'Fluxos',icon:ListChecks},
  {name:'Mensagens prontas',icon:MessageSquareText},
  {name:'Comandos',icon:Command},
  {name:'Templates',icon:FileText},
  {name:'WhatsApp',icon:MessageCircle},
  {name:'Configurações',icon:Settings},
]
type MessageTemplate = {id:string;name:string;caption:string;image:string;category:string;status?:boolean}
type AutomationSettings = {automation_enabled:boolean;flows_enabled:boolean;commands_enabled:boolean;response_delay_seconds:number;allow_private:boolean;allow_groups:boolean;reply_saved:boolean;reply_unsaved:boolean;blocked_numbers:string[]}
const DEFAULT_AUTOMATION_SETTINGS:AutomationSettings = {automation_enabled:true,flows_enabled:true,commands_enabled:true,response_delay_seconds:3,allow_private:true,allow_groups:false,reply_saved:true,reply_unsaved:true,blocked_numbers:[]}
async function normalizeWhatsAppImageData(data:string):Promise<string>{
  if(!data.startsWith('data:image/')||data.startsWith('data:image/jpeg'))return data
  const img=new Image()
  await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error('Não foi possível converter uma imagem já cadastrada.'));img.src=data})
  const maxSide=1600
  const ratio=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio))
  canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio))
  const ctx=canvas.getContext('2d')
  if(!ctx)throw new Error('Não foi possível preparar a imagem para o WhatsApp.')
  ctx.fillStyle='#ffffff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(img,0,0,canvas.width,canvas.height)
  return canvas.toDataURL('image/jpeg',0.84)
}
function App() {
  const [active,setActive] = useState<Section>(() => {
    const saved = localStorage.getItem('botmg-active-section')
    const allowed: Section[] = ['Visão geral','Typebot','Fluxos','Comandos','Templates','Mensagens prontas','WhatsApp','Configurações']
    if (saved === 'Modelos') return 'Templates'
    return allowed.includes(saved as Section) ? saved as Section : 'Visão geral'
  })
  useEffect(() => {
    localStorage.setItem('botmg-active-section', active)
  }, [active])
  const [sidebarCollapsed,setSidebarCollapsed] = useState(false)
  const [theme,setTheme] = useState<'light'|'dark'>(() => (localStorage.getItem('botmg-theme') as 'light'|'dark') || 'light')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('botmg-theme', theme)
  }, [theme])
  // Nunca mostrar comandos de exemplo: a lista vem só do banco (ou do cache local da última carga).
  const [commands,setCommands] = useState<BotCommand[]>(()=>{try{const saved=localStorage.getItem('botmg-commands');return saved?JSON.parse(saved) as BotCommand[]:[]}catch{return []}})
  useEffect(()=>{localStorage.setItem('botmg-commands',JSON.stringify(commands))},[commands])
  const [editingCommandId,setEditingCommandId] = useState<number|string|null>(null)
  const [messageTemplates,setMessageTemplates] = useState<MessageTemplate[]>(()=>{try{return JSON.parse(localStorage.getItem('botmg-message-templates')||'[]') as MessageTemplate[]}catch{return []}})
  const [templateModal,setTemplateModal] = useState(false)
  const [editingTemplateId,setEditingTemplateId] = useState<string|null>(null)
  const [readyModal,setReadyModal] = useState(false)
  const [readyName,setReadyName] = useState('')
  const [readyText,setReadyText] = useState('')
  const [editingReadyId,setEditingReadyId] = useState<string|null>(null)
  const [templateName,setTemplateName] = useState('')
  const [templateCaption,setTemplateCaption] = useState('')
    const [templateImage,setTemplateImage] = useState('')
  const [templateImageName,setTemplateImageName] = useState('')
  useEffect(()=>{localStorage.setItem('botmg-message-templates',JSON.stringify(messageTemplates))},[messageTemplates])
  const [search,setSearch] = useState('')
  const [toast,setToast] = useState('')
  const [modal,setModal] = useState(false)
  const [deleteConfirmation,setDeleteConfirmation] = useState<{name:string;onConfirm:()=>void|Promise<void>}|null>(null)
  const [savingCommand,setSavingCommand] = useState(false)
  const [processingCommandImage,setProcessingCommandImage] = useState(false)
  const [waStatus,setWaStatus] = useState('UNKNOWN')
  const [waQr,setWaQr] = useState<string|null>(null)
  const [waBusy,setWaBusy] = useState(false)
  const [waError,setWaError] = useState('')
  const [waMe,setWaMe] = useState<{id?:string;pushName?:string}|null>(null)
  const [whatsappGroups,setWhatsappGroups] = useState<{id:string;name:string}[]>([])
  const [groupsLoading,setGroupsLoading] = useState(false)
  const [groupsError,setGroupsError] = useState('')
  const [groupSearch,setGroupSearch] = useState('')
  const [selectedCommandGroups,setSelectedCommandGroups] = useState<string[]>([])
  const [waAccessCode,setWaAccessCode] = useState(() => { const stored = readStoredSession(); return stored && stored.expires_at > Math.floor(Date.now()/1000) + 60 ? stored.access_token : '' })
  useEffect(() => {
    const renew = async () => {
      const stored = readStoredSession()
      if (!stored) { setWaAccessCode(''); return }
      if (stored.expires_at > Math.floor(Date.now()/1000) + 600) { setWaAccessCode(stored.access_token); return }
      try {
        const fresh = await requestSupabaseToken({refresh_token: stored.refresh_token}, 'refresh_token')
        writeStoredSession(fresh)
        setWaAccessCode(fresh.access_token)
      } catch {
        writeStoredSession(null)
        setWaAccessCode('')
      }
    }
    void renew()
    const timer = window.setInterval(renew, 5 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [])
  const [accessCodeInput,setAccessCodeInput] = useState('')
  const [accessCodeSaving,setAccessCodeSaving] = useState(false)
  const waRefreshInFlight = useRef(false)
  const localWriteVersion = useRef(0)
  const pendingWrites = useRef(0)
  const [backendReady,setBackendReady] = useState(false)
  const syncQueue = useRef<Promise<void>>(Promise.resolve())
  const [automationSettings,setAutomationSettings] = useState<AutomationSettings>(DEFAULT_AUTOMATION_SETTINGS)
  const automationSettingsRef = useRef<AutomationSettings>(DEFAULT_AUTOMATION_SETTINGS)
  useEffect(()=>{automationSettingsRef.current=automationSettings},[automationSettings])
  const [serverFlows,setServerFlows] = useState<{id:string;name:string;flow_data:{blocks?:FlowBlock[];connections?:{from:number;to:number}[];triggers?:string[]};status:string}[]>([])
  useEffect(() => {
    let active = true
    if (!waAccessCode) { setBackendReady(false); return }
    setBackendReady(false)
    fetch('/api/botmg/snapshot',{cache:'no-store',headers:{'X-BOTMG-Access':waAccessCode}})
      .then(async response => {
        const data = await response.json() as {commands?:BotCommand[];templates?:MessageTemplate[];flows?:{id:string;name:string;flow_data:{blocks?:FlowBlock[];connections?:{from:number;to:number}[];triggers?:string[]};status:string}[];settings?:Partial<AutomationSettings>;error?:string}
        if (!response.ok) throw new Error(data.error || 'Não foi possível carregar os dados do servidor BOTMG.')
        if (!active) return
        const loadedCommands=Array.isArray(data.commands)?data.commands:[]
        const normalizedCommands=await Promise.all(loadedCommands.map(async command=>({...command,image:await normalizeWhatsAppImageData(command.image||'')})))
        if (!active) return
        setCommands(normalizedCommands)
        setMessageTemplates(Array.isArray(data.templates)?await Promise.all(data.templates.map(async template=>({...template,image:await normalizeWhatsAppImageData(template.image||'')}))):[])
        setServerFlows(Array.isArray(data.flows)?data.flows:[])
        const loadedSettings={...DEFAULT_AUTOMATION_SETTINGS,...(data.settings||{}),blocked_numbers:Array.from(new Set((Array.isArray(data.settings?.blocked_numbers)?data.settings.blocked_numbers:[]).map(value=>String(value).replace(/\D/g,'')).filter(value=>value.length>=8&&value.length<=15)))}
        automationSettingsRef.current=loadedSettings
        setAutomationSettings(loadedSettings)
        setBackendReady(true)
        setWaError('')
      })
      .catch(error => {
        if (!active) return
        setBackendReady(false)
        setWaError(error instanceof Error?error.message:'Falha ao conectar os dados do BOTMG.')
      })
    return () => { active = false }
  }, [waAccessCode])
  useEffect(() => {
    if (!backendReady || !waAccessCode) return
    const payload = {commands,settings:{mode:'automatic',...automationSettingsRef.current,reply_unknown:false}}
    void persistBotData(payload)
      .then(() => setWaError(''))
      .catch(error => {
        const message = error instanceof Error ? error.message : 'Não foi possível sincronizar as alterações com o servidor BOTMG.'
        setWaError(message)
        notify(message)
      })
  }, [commands,backendReady,waAccessCode])
  useEffect(() => {
    if (!backendReady || !waAccessCode) return
    const payload = {templates:messageTemplates}
    void persistBotData(payload)
      .then(() => setWaError(''))
      .catch(error => {
        const message = error instanceof Error ? error.message : 'Não foi possível sincronizar as alterações com o servidor BOTMG.'
        setWaError(message)
        notify(message)
      })
  }, [messageTemplates,backendReady,waAccessCode])
  // Dados compartilhados são carregados na abertura e atualizados ao voltar à aba.
  // Não consultar o snapshot em loop: ele inclui imagens Base64 e gera tráfego repetido.
  useEffect(() => {
    if (!backendReady || !waAccessCode) return
    let active = true
    let inFlight = false
    let lastRefreshAt = 0
    const refreshSharedData = async () => {
      if (inFlight || document.visibilityState === 'hidden' || Date.now() - lastRefreshAt < 15000) return
      inFlight = true
      lastRefreshAt = Date.now()
      const versionAtStart = localWriteVersion.current
      try {
        const response = await fetch('/api/botmg/snapshot-light',{cache:'no-store',headers:{'X-BOTMG-Access':waAccessCode}})
        const data = await response.json() as {commands?:BotCommand[];templates?:MessageTemplate[];flows?:{id:string;name:string;flow_data:{blocks?:FlowBlock[];connections?:{from:number;to:number}[];triggers?:string[]};status:string}[];settings?:Partial<AutomationSettings>;error?:string}
        if (!response.ok) throw new Error(data.error || 'Falha ao atualizar os dados compartilhados.')
        if (!active) return
        const canApplyServerData = pendingWrites.current === 0 && localWriteVersion.current === versionAtStart
        const nextCommands=Array.isArray(data.commands)?await Promise.all(data.commands.map(async command=>({...command,image:await normalizeWhatsAppImageData(command.image||'')}))):[]
        if (!active) return
        if (canApplyServerData) setCommands(current=>{
          const cachedImages=new Map(current.map(command=>[String(command.id),command.image||'']))
          const merged=nextCommands.map(command=>({...command,image:command.image||cachedImages.get(String(command.id))||''}))
          return JSON.stringify(current)===JSON.stringify(merged)?current:merged
        })
        const nextTemplates=Array.isArray(data.templates)?await Promise.all(data.templates.map(async template=>({...template,image:await normalizeWhatsAppImageData(template.image||'')}))):[]
        if (canApplyServerData) setMessageTemplates(current=>{
          const cachedImages=new Map(current.map(template=>[String(template.id),template.image||'']))
          const merged=nextTemplates.map(template=>({...template,image:template.image||cachedImages.get(String(template.id))||''}))
          return JSON.stringify(current)===JSON.stringify(merged)?current:merged
        })
        const nextFlows=Array.isArray(data.flows)?data.flows:[]
        setServerFlows(current=>JSON.stringify(current)===JSON.stringify(nextFlows)?current:nextFlows)
        if (data.settings) {
          const nextSettings={...DEFAULT_AUTOMATION_SETTINGS,...data.settings}
          automationSettingsRef.current=nextSettings
          setAutomationSettings(current=>JSON.stringify(current)===JSON.stringify(nextSettings)?current:nextSettings)
        }
      } catch(error) {
        if (active) setWaError(error instanceof Error?error.message:'Falha ao atualizar dados compartilhados.')
      } finally {
        inFlight = false
      }
    }
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refreshSharedData()
    }
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      active = false
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  },[backendReady,waAccessCode])
  const connected = waStatus === 'WORKING'
  const loadWhatsAppGroups = async () => {
    if (!waAccessCode) { setGroupsError('Informe o código de acesso do BOTMG.'); return }
    setGroupsLoading(true)
    setGroupsError('')
    try {
      const response = await fetch('/api/botmg/groups',{cache:'no-store',headers:{'X-BOTMG-Access':waAccessCode}})
      const data = await response.json() as {groups?:{id:string;name:string}[];error?:string}
      if (!response.ok) throw new Error(data.error || 'Não foi possível carregar os grupos do WhatsApp.')
      setWhatsappGroups(Array.isArray(data.groups)?data.groups:[])
    } catch(error) {
      setGroupsError(error instanceof Error?error.message:'Falha ao buscar grupos do WhatsApp.')
    } finally {
      setGroupsLoading(false)
    }
  }
  useEffect(() => {
    if (waStatus === 'WORKING' && waAccessCode) void loadWhatsAppGroups()
  }, [waStatus,waAccessCode])
  const refreshWhatsApp = async () => {
    if (waRefreshInFlight.current) return
    waRefreshInFlight.current = true
    try {
      const response = await fetch('/api/whatsapp/status',{cache:'no-store'})
      const data = await response.json() as {status?:string;me?:{id?:string;pushName?:string}|null;error?:string}
      if (!response.ok) throw new Error(data.error || 'Não foi possível consultar o WhatsApp.')
      const status = data.status || 'UNKNOWN'
      setWaStatus(status)
      setWaMe(data.me || null)
      if (status === 'SCAN_QR_CODE') {
        const qrResponse = await fetch('/api/whatsapp/qr',{cache:'no-store'})
        const qrData = await qrResponse.json() as {mimetype?:string;data?:string;error?:string}
        if (qrResponse.ok && qrData.data) setWaQr('data:'+(qrData.mimetype || 'image/png')+';base64,'+qrData.data)
        else setWaQr(null)
      } else if (status === 'WORKING') {
        setWaQr(null)
        setWaError('')
      } else {
        setWaQr(null)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha ao consultar a conexão.'
      setWaStatus('UNKNOWN')
      setWaMe(null)
      setWaQr(null)
      setWaError(message)
    } finally {
      waRefreshInFlight.current = false
    }
  }
  useEffect(() => {
    if (active !== 'WhatsApp') return
    void refreshWhatsApp()
    const timer = window.setInterval(() => { void refreshWhatsApp() }, 30000)
    return () => window.clearInterval(timer)
  }, [active])
  const startWhatsApp = async () => {
    setWaBusy(true)
    setWaError('')
    try {
      const response = await fetch('/api/whatsapp/start',{method:'POST'})
      const data = await response.json() as {status?:string;error?:string}
      if (!response.ok) throw new Error(data.error || 'Não foi possível iniciar o WhatsApp.')
      if (data.status) setWaStatus(data.status)
      await refreshWhatsApp()
      notify('Solicitação enviada. Aguarde o QR Code aparecer.')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha ao iniciar o WhatsApp.'
      setWaError(message)
      notify(message)
    } finally {
      setWaBusy(false)
    }
  }
  const disconnectWhatsApp = async () => {
    if (waBusy) return
    setWaBusy(true)
    setWaError('')
    try {
      const response = await fetch('/api/whatsapp/logout',{method:'POST'})
      const data = await response.json() as {status?:string;error?:string}
      if (!response.ok) throw new Error(data.error || 'Não foi possível desconectar o WhatsApp.')
      setWaQr(null)
      setWaMe(null)
      setWaStatus(data.status || 'STOPPED')
      await refreshWhatsApp()
      notify('WhatsApp desconectado. Gere um novo QR Code para conectar outro número.')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha ao desconectar o WhatsApp.'
      setWaError(message)
      notify(message)
    } finally {
      setWaBusy(false)
    }
  }
  const [newCmd,setNewCmd] = useState('')
  const [newTitle,setNewTitle] = useState('')
  const [triggerType,setTriggerType] = useState('Palavra ou mensagem exata')
  const [responseTime,setResponseTime] = useState('3 segundos')
  const [responseText,setResponseText] = useState('')
  const [commandImage,setCommandImage] = useState<File|null>(null)
  const [commandImageData,setCommandImageData] = useState('')
  const [commandEnabled,setCommandEnabled] = useState(true)
  const [settings,setSettings] = useState<{welcome:boolean;away:boolean;notifications:boolean;saveContacts:boolean}>(()=>{const defaults={welcome:false,away:false,notifications:false,saveContacts:false};try{const saved=localStorage.getItem('botmg-local-preferences-v2');return saved?{...defaults,...JSON.parse(saved)}:defaults}catch{return defaults}})
  useEffect(()=>{try{localStorage.setItem('botmg-local-preferences-v2',JSON.stringify(settings))}catch(error){console.error('Não foi possível persistir as preferências locais do BOTMG.',error)}},[settings])
  const [savingPreferences,setSavingPreferences] = useState(false)
  const [settingsTab,setSettingsTab] = useState<'Geral'|'Atendimento'|'Notificações'|'Segurança'>(()=>{const saved=localStorage.getItem('botmg-settings-tab');return saved==='Atendimento'||saved==='Notificações'||saved==='Segurança'?saved:'Geral'})
  useEffect(()=>{localStorage.setItem('botmg-settings-tab',settingsTab)},[settingsTab])
  const [blockedNumberInput,setBlockedNumberInput] = useState('')
  const [savingBlockedNumbers,setSavingBlockedNumbers] = useState(false)
  const addBlockedNumber = () => {
    const number = blockedNumberInput.replace(/\D/g, '')
    if (number.length < 8 || number.length > 15) {
      notify('Informe um número válido com DDI e DDD.')
      return
    }
    if ((automationSettings.blocked_numbers || []).includes(number)) {
      setBlockedNumberInput('')
      notify('Esse número já está na lista de bloqueados.')
      return
    }
    setAutomationSettings(current => ({
      ...current,
      blocked_numbers: [...(current.blocked_numbers || []), number],
    }))
    setBlockedNumberInput('')
    notify('Número acrescentado à lista. Clique em Salvar alterações para gravar.')
  }
  const notify=(s:string)=>{setToast(s);window.setTimeout(()=>setToast(''),2600)}
  const persistBotData = (payload:unknown):Promise<void> => {
    localWriteVersion.current += 1
    pendingWrites.current += 1
    const request = syncQueue.current.then(async () => {
      const response = await fetch('/api/botmg/sync',{
        method:'POST',
        headers:{'Content-Type':'application/json','X-BOTMG-Access':waAccessCode},
        body:JSON.stringify(payload)
      })
      const data = await response.json().catch(() => ({})) as {error?:string;ok?:boolean}
      if (!response.ok) throw new Error(data.error || ('O servidor recusou salvar as alterações (HTTP '+response.status+').'))
      if (data.ok !== true) throw new Error(data.error || 'O servidor não confirmou a gravação no banco de dados.')
    })
    request.then(() => { pendingWrites.current -= 1 }, () => { pendingWrites.current -= 1 })
    syncQueue.current = request.catch(() => {})
    return request
  }
  const title = sectionLabel[active]
  const subtitle:Record<Section,string> = {
    'Visão geral':'Acompanhe sua operação e continue de onde parou.',
    Typebot:'Crie e organize seus fluxos de atendimento.',
    Fluxos:'Veja seus fluxos cadastrados e abra qualquer um para editar.',
    'Mensagens prontas':'Textos prontos para enviar rapidamente nos fluxos.',
    Comandos:'Automatize respostas com atalhos e palavras-chave.',
    Templates:'Crie e gerencie seus modelos de mensagem.',
    WhatsApp:'Gerencie sua conexão e os canais de atendimento.',
    Configurações:'Personalize o funcionamento do seu BOTMG.',
  }
  const toggleCommand=async(id:number|string)=>{const item=commands.find(c=>c.id===id);if(!item)return;if(!backendReady||!waAccessCode){notify('Aguarde a conexão com o banco BOTMG.');return}const next=commands.map(c=>c.id===id?{...c,status:!c.status}:c);try{await persistBotData({commands:next,settings:{mode:'automatic',...automationSettingsRef.current,reply_unknown:false}});setCommands(next);notify(!item.status?'Comando ativado.':'Comando desativado.')}catch(error){notify(error instanceof Error?error.message:'Não foi possível alterar o comando.')}}
  const toggleReadyMessage=async(id:string)=>{const item=messageTemplates.find(t=>t.id===id);if(!item)return;if(!backendReady||!waAccessCode){notify('Aguarde a conexão com o banco BOTMG.');return}const next=messageTemplates.map(t=>t.id===id?{...t,status:t.status===false}:t);try{await persistBotData({templates:next});setMessageTemplates(next);notify(item.status===false?'Mensagem pronta ativada.':'Mensagem pronta desativada.')}catch(error){notify(error instanceof Error?error.message:'Não foi possível alterar a mensagem pronta.')}}
  const saveReadyMessage=async()=>{if(!readyName.trim()||!readyText.trim()){notify('Informe um nome e o texto da mensagem.');return}if(!backendReady||!waAccessCode){notify('Aguarde a conexão com o banco BOTMG antes de salvar.');return}const nextTemplates=editingReadyId?messageTemplates.map(t=>t.id===editingReadyId?{...t,name:readyName.trim(),caption:readyText.trim(),image:'',category:READY_CATEGORY}:t):[...messageTemplates,{id:crypto.randomUUID(),name:readyName.trim(),caption:readyText.trim(),image:'',category:READY_CATEGORY}];try{await persistBotData({templates:nextTemplates});setMessageTemplates(nextTemplates);setReadyName('');setReadyText('');setEditingReadyId(null);setReadyModal(false);notify(editingReadyId?'Mensagem atualizada no BOTMG e no Supabase.':'Mensagem pronta salva no BOTMG e no Supabase.')}catch(error){notify(error instanceof Error?error.message:'Não foi possível salvar a mensagem no banco.')}}
  const saveMessageTemplate=async()=>{if(!templateName.trim()||(!templateCaption.trim()&&!templateImage)){notify('Informe um nome e uma legenda ou imagem.');return}try{const compatibleImage=await normalizeWhatsAppImageData(templateImage);if(editingTemplateId){setMessageTemplates(v=>v.map(t=>t.id===editingTemplateId?{...t,name:templateName.trim(),caption:templateCaption,image:compatibleImage}:t));setEditingTemplateId(null);setTemplateName('');setTemplateCaption('');setTemplateImage('');setTemplateImageName('');setTemplateModal(false);notify('Modelo atualizado!');return}setMessageTemplates(v=>[...v,{id:crypto.randomUUID(),name:templateName.trim(),caption:templateCaption,image:compatibleImage,category:''}]);setTemplateName('');setTemplateCaption('');setTemplateImage('');setTemplateImageName('');setTemplateModal(false);notify('Modelo salvo na biblioteca!')}catch(error){notify(error instanceof Error?error.message:'Não foi possível preparar a imagem do modelo.')}}
  const removeMessageTemplate=(id:string)=>{const item=messageTemplates.find(t=>t.id===id);if(!item)return;setDeleteConfirmation({name:item.name,onConfirm:async()=>{if(!backendReady||!waAccessCode){notify('Aguarde a conexão com o banco BOTMG antes de excluir.');return}const nextTemplates=messageTemplates.filter(t=>t.id!==id);try{await persistBotData({templates:nextTemplates});setMessageTemplates(nextTemplates);notify('Modelo excluído do BOTMG e do Supabase.')}catch(error){notify(error instanceof Error?error.message:'Não foi possível excluir o modelo do banco.')}}})}
  const processCommandImage=async(file:File)=>{
    setCommandImage(file)
    setProcessingCommandImage(true)
    try{
      const url=URL.createObjectURL(file)
      try{
        const img=new Image()
        await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error('Não foi possível ler essa imagem.'));img.src=url})
        const maxSide=1600
        const ratio=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight))
        const canvas=document.createElement('canvas')
        canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio))
        canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio))
        const ctx=canvas.getContext('2d')
        if(!ctx)throw new Error('Não foi possível preparar a imagem.')
        ctx.drawImage(img,0,0,canvas.width,canvas.height)
        let data=canvas.toDataURL('image/jpeg',0.84)
        let mb=(data.length-data.indexOf(',')-1)*0.75/1024/1024
        if(mb>3){
          canvas.width=Math.max(1,Math.round(canvas.width*0.72));canvas.height=Math.max(1,Math.round(canvas.height*0.72))
          ctx.drawImage(img,0,0,canvas.width,canvas.height)
          data=canvas.toDataURL('image/jpeg',0.72)
          mb=(data.length-data.indexOf(',')-1)*0.75/1024/1024
        }
        if(mb>3.5)throw new Error('A imagem continua muito grande. Escolha uma imagem menor que 3,5 MB.')
        setCommandImageData(data)
        notify('Imagem preparada para envio ('+mb.toFixed(1)+' MB).')
      }finally{URL.revokeObjectURL(url)}
    }catch(error){setCommandImage(null);setCommandImageData('');notify(error instanceof Error?error.message:'Falha ao preparar a imagem.')}
    finally{setProcessingCommandImage(false)}
  }
  const resetCommandForm=()=>{setNewCmd('');setNewTitle('');setTriggerType('Palavra ou mensagem exata');setResponseTime('3 segundos');setResponseText('');setCommandImage(null);setCommandImageData('');setCommandEnabled(true);setSelectedCommandGroups([]);setGroupSearch('');setEditingCommandId(null)}
  const addCommand=async()=>{
    if(!newCmd.trim()||!newTitle.trim()||!responseText.trim()){notify('Preencha o nome, o gatilho e a resposta.');return}
    if(!waAccessCode||!backendReady){notify('Aguarde a conexão com o banco BOTMG antes de salvar.');return}
    if(savingCommand||processingCommandImage)return
    const item:BotCommand={id:editingCommandId??Date.now(),cmd:(newCmd.trim().startsWith('/')||newCmd.trim().startsWith('#'))?newCmd.trim():'#'+newCmd.trim(),title:newTitle.trim(),desc:responseText.trim(),status:commandEnabled,trigger:triggerType,responseTime,image:commandImageData,targetGroups:selectedCommandGroups}
    const nextCommands=editingCommandId===null?[...commands,item]:commands.map(c=>c.id===editingCommandId?item:c)
    setSavingCommand(true)
    try{
      await persistBotData({commands:nextCommands,settings:{mode:'automatic',...automationSettings,reply_unknown:false}})
      setCommands(nextCommands)
      setWaError('')
      resetCommandForm()
      setModal(false)
      notify(editingCommandId===null?'Comando gravado no banco com sucesso':'Alterações gravadas no banco com sucesso')
    }catch(error){
      const message=error instanceof Error?error.message:'Falha ao gravar o comando no banco BOTMG.'
      setWaError(message)
      notify('Não foi possível salvar: '+message)
    }finally{setSavingCommand(false)}
  }
  const editCommand=(c:BotCommand)=>{setEditingCommandId(c.id);setNewCmd(c.cmd);setNewTitle(c.title);setTriggerType(c.trigger);setResponseTime(c.responseTime||'3 segundos');setResponseText(c.desc);setCommandEnabled(c.status);setSelectedCommandGroups(c.targetGroups||[]);setGroupSearch('');setCommandImageData(c.image||'');setCommandImage(null);setModal(true)}
  const deleteCommand=(id:number|string)=>{const item=commands.find(c=>c.id===id);if(!item)return;setDeleteConfirmation({name:item.title||item.cmd,onConfirm:async()=>{if(!backendReady||!waAccessCode){notify('Aguarde a conexão com o banco BOTMG antes de excluir.');return}const nextCommands=commands.filter(c=>c.id!==id);try{await persistBotData({commands:nextCommands,settings:{mode:'automatic',...automationSettings,reply_unknown:false}});setCommands(nextCommands);notify('Comando excluído do BOTMG e do Supabase.')}catch(error){notify(error instanceof Error?error.message:'Não foi possível excluir o comando do banco.')}}})}

  const page = () => {
    if(active==='Visão geral') return <Dashboard setActive={setActive} commands={commands} serverFlows={serverFlows} connected={connected} accessCode={waAccessCode}/>
    const deleteFlow=(f:{id:string;name:string;flow_data:unknown;status:string})=>{setDeleteConfirmation({name:f.name,onConfirm:async()=>{if(!waAccessCode){notify('Entre novamente no painel.');return}try{const response=await fetch('/api/botmg/flow-delete',{method:'POST',headers:{'Content-Type':'application/json','X-BOTMG-Access':waAccessCode},body:JSON.stringify({id:f.id})});const data=await response.json() as {ok?:boolean;error?:string};if(!response.ok||data.ok!==true)throw new Error(data.error||'Não foi possível apagar o fluxo.');setServerFlows(v=>v.filter(x=>x.id!==f.id));try{if(localStorage.getItem('botmg-open-flow')===f.id)localStorage.removeItem('botmg-open-flow')}catch{};notify('Fluxo apagado do BOTMG e do Supabase.')}catch(error){notify(error instanceof Error?error.message:'Falha ao apagar o fluxo.')}}})}
    const setFlowStatus=async(f:{id:string;name:string;flow_data:unknown;status:string},status:'active'|'paused')=>{
      if(!waAccessCode){notify('Entre novamente no painel.');return}
      try{
        const response=await fetch('/api/botmg/flow',{method:'POST',headers:{'Content-Type':'application/json','X-BOTMG-Access':waAccessCode},body:JSON.stringify({flow:{id:f.id,name:f.name,description:'',flow_data:f.flow_data,status}})})
        const data=await response.json() as {ok?:boolean;error?:string}
        if(!response.ok||data.ok!==true)throw new Error(data.error||'Não foi possível alterar o status do fluxo.')
        setServerFlows(v=>v.map(x=>x.id===f.id?{...x,status}:x))
        notify(status==='active'?'Fluxo ativado.':'Fluxo desativado.')
      }catch(error){notify(error instanceof Error?error.message:'Falha ao alterar o fluxo.')}
    }
    if(active==='Fluxos') return <section className="page-content commands-page"><div className="commands-toolbar"><span className="muted">{serverFlows.length} fluxos</span><button className="btn primary" onClick={()=>{try{localStorage.removeItem('botmg-open-flow')}catch{};setActive('Typebot')}}><Plus size={16}/> Criar fluxo</button></div>{serverFlows.length===0?<div className="empty-state panel"><div className="empty-icon"><ListChecks size={26}/></div><h3>Nenhum fluxo cadastrado</h3><p>Os fluxos criados no Typebot aparecerão aqui.</p></div>:<div className="command-list">{serverFlows.map(f=><article className="command-item panel" key={f.id}><div className="command-item-main"><div className="command-item-name"><b>{f.name}</b></div></div><button className={'switch botmg-status-toggle '+(f.status==='active'?'on':'')} onClick={()=>setFlowStatus(f,f.status==='active'?'paused':'active')} aria-label={f.status==='active'?'Desativar fluxo':'Ativar fluxo'} aria-pressed={f.status==='active'} title={f.status==='active'?'Desativar':'Ativar'}><i/></button><button className="command-edit-btn botmg-action-btn" title="Editar fluxo" aria-label="Editar fluxo" onClick={()=>{try{localStorage.setItem('botmg-open-flow',f.id)}catch{};setActive('Typebot')}}><Pencil size={15}/></button><button className="command-delete-btn botmg-action-btn" title="Apagar fluxo" aria-label="Apagar fluxo" onClick={()=>deleteFlow(f)}><Trash2 size={15}/></button></article>)}</div>}</section>
    if(active==='Typebot') return <TypebotBuilder notify={notify} templates={messageTemplates} accessCode={waAccessCode} serverFlows={serverFlows} automationSettings={automationSettings} onAutomationSettingsChange={setAutomationSettings}/>
    if(active==='Comandos') return <section className="page-content commands-page"><div className="commands-toolbar"><div className="searchbox"><Search size={16}/><input placeholder="Buscar comando..." value={search} onChange={e=>setSearch(e.target.value)}/></div><span className="muted">{commands.length} comandos</span><button className="btn primary" onClick={()=>{resetCommandForm();setModal(true)}}><Plus size={16}/> Novo comando</button></div>{commands.filter(c=>(c.cmd+c.title+c.desc).toLowerCase().includes(search.toLowerCase())).length===0?<div className="empty-state panel"><div className="empty-icon"><Command size={25}/></div><h3>Nenhum comando encontrado</h3><p>Crie um comando com nome, gatilho e resposta automática.</p></div>:<div className="command-list">{commands.filter(c=>(c.cmd+c.title+c.desc).toLowerCase().includes(search.toLowerCase())).map(c=><article className="command-item panel" key={c.id}><div className="command-item-main"><div className="command-item-name"><b>{c.title}</b><code>{c.cmd}</code></div><div className="command-item-meta"><span>{c.trigger}</span><span>Resposta: {c.responseTime||'Imediato'}</span></div>{(c.targetGroups||[]).length>0&&<small className="command-saved-groups">Grupo(s) autorizado(s): {(c.targetGroups||[]).map(id=>whatsappGroups.find(g=>g.id===id)?.name||id).join(', ')}</small>}</div><button className={'switch botmg-status-toggle '+(c.status?'on':'')} onClick={()=>toggleCommand(c.id)} aria-label="Alternar comando"><i/></button><button className="command-edit-btn botmg-action-btn" title="Editar comando" aria-label="Editar comando" onClick={()=>editCommand(c)}><Pencil size={15}/></button><button className="command-delete-btn botmg-action-btn" title="Apagar comando" aria-label="Apagar comando" onClick={()=>deleteCommand(c.id)}><Trash2 size={15}/></button></article>)}</div>}</section>
    if(active==='Mensagens prontas') { const ready=messageTemplates.filter(t=>t.category===READY_CATEGORY); return <section className="page-content commands-page"><div className="commands-toolbar"><span className="muted">{ready.length} mensagens</span><button className="btn primary" onClick={()=>{setEditingReadyId(null);setReadyName('');setReadyText('');setReadyModal(true)}}><Plus size={16}/> Nova mensagem</button></div>{ready.length===0?<div className="empty-state panel"><div className="empty-icon"><MessageSquareText size={26}/></div><h3>Nenhuma mensagem pronta</h3><p>Crie textos prontos para usar nos fluxos sem precisar digitar de novo.</p></div>:<div className="command-list">{ready.map(m=><article className="command-item panel" key={m.id}><div className="command-item-main"><div className="command-item-name"><b>{m.name}</b></div></div><button className={'switch botmg-status-toggle '+(m.status!==false?'on':'')} onClick={()=>void toggleReadyMessage(m.id)} aria-label="Ativar ou desativar mensagem pronta" aria-pressed={m.status!==false}><i/></button><button className="command-edit-btn botmg-action-btn" title="Editar mensagem" aria-label="Editar mensagem" onClick={()=>{setEditingReadyId(m.id);setReadyName(m.name);setReadyText(m.caption);setReadyModal(true)}}><Pencil size={15}/></button><button className="command-delete-btn botmg-action-btn" title="Apagar mensagem" aria-label="Apagar mensagem" onClick={()=>removeMessageTemplate(m.id)}><Trash2 size={15}/></button></article>)}</div>}</section> }
    if(active==='Templates') return <section className="page-content"><div className="commands-toolbar"><span className="muted">{messageTemplates.filter(t=>t.category!==READY_CATEGORY).length} modelos</span><button className="btn primary" onClick={()=>{setEditingTemplateId(null);setTemplateName('');setTemplateCaption('');setTemplateImage('');setTemplateImageName('');setTemplateModal(true)}}><Plus size={16}/> Novo modelo</button></div>{messageTemplates.filter(t=>t.category!==READY_CATEGORY).length===0?<div className="empty-state panel"><div className="empty-icon"><FileText size={26}/></div><h3>Nenhum modelo cadastrado</h3><p>Seus modelos criados aparecerão aqui.</p></div>:<div className="saved-template-grid">{messageTemplates.filter(t=>t.category!==READY_CATEGORY).map(t=><article className="saved-template-card panel" key={t.id}>{t.image?<img src={t.image} alt={t.name}/>:<div className="saved-template-no-image"><FileText size={28}/></div>}<div className="saved-template-content"><h3>{t.name}</h3><p>{t.caption||'Sem legenda'}</p><div className="saved-template-actions"><button className="text-action" onClick={()=>{setActive('Typebot');notify('Selecione este modelo no bloco Modelo de mensagem.')}}>Usar no fluxo <ArrowRight size={14}/></button><button className="text-action" onClick={()=>{setEditingTemplateId(t.id);setTemplateName(t.name);setTemplateCaption(t.caption);setTemplateImage(t.image);setTemplateImageName('');setTemplateModal(true)}}>Editar</button><button className="icon-btn" title="Excluir modelo" onClick={()=>removeMessageTemplate(t.id)}><Trash2 size={15}/></button></div></div></article>)}</div>}</section>
    if(active==='WhatsApp') return <section className="page-content"><div className="section-head"><div><div className="eyebrow">CANAIS CONECTADOS</div><h2>Seu WhatsApp, suas regras.</h2><p>O status é atualizado automaticamente enquanto esta tela estiver aberta.</p></div><span className={'status-pill '+(connected?'good':waStatus==='UNKNOWN'?'pending':'pending')}><i/>{connected?'Conectado':waStatus==='UNKNOWN'?'Verificando conexão':waStatus==='SCAN_QR_CODE'?'Aguardando leitura':waStatus==='STARTING'?'Iniciando':'Desconectado'}</span></div><div className="whatsapp-grid"><div className="panel connection-panel"><div className="wa-brand"><div className="wa-logo"><MessageCircle size={26}/></div><div><b>WhatsApp BOTMG</b><small>Conexão independente · WAHA</small></div><span className="push-right status-dot-label"><i className={connected?'green-dot':''}/>{connected?'Conectado':waStatus==='UNKNOWN'?'Verificando':waStatus==='SCAN_QR_CODE'?'QR disponível':'Desconectado'}</span></div><div className="qr-placeholder" style={{minHeight:300}}>{connected?<><div className="qr-art"><CheckCircle2 size={78} strokeWidth={1.4}/></div><b>WhatsApp conectado!</b><p>{waMe?.pushName || 'Seu número está conectado ao BOTMG.'}</p><small>{waMe?.id?.replace('@c.us','') || ''}</small></>:waQr?<><img src={waQr} alt="QR Code para conectar o WhatsApp" style={{width:240,maxWidth:'100%',height:'auto',borderRadius:12,background:'#fff',padding:10}}/><b>Escaneie com o WhatsApp</b><p>Abra o WhatsApp no celular → Aparelhos conectados → Conectar aparelho.</p></>:<><div className="qr-art"><QrCode size={86} strokeWidth={1.2}/></div><b>{waStatus==='SCAN_QR_CODE'?'Preparando QR Code...':waStatus==='UNKNOWN'?'Consultando conexão...':'QR Code de conexão'}</b><p>{waStatus==='STARTING'?'O WhatsApp está iniciando. Aguarde alguns segundos.':waStatus==='FAILED'?'A sessão precisa ser reiniciada. Gere um novo QR Code.':waStatus==='UNKNOWN'?'Estamos consultando o estado real da sessão.':'O WhatsApp está desconectado. Gere o QR Code para conectar um número.'}</p></>}</div>{connected?<button className="btn outline full" onClick={disconnectWhatsApp} disabled={waBusy}>{waBusy?'Desconectando...':'Desconectar WhatsApp'}</button>:<button className="btn primary full" onClick={startWhatsApp} disabled={waBusy||waStatus==='UNKNOWN'}>{waBusy?'Iniciando conexão...':waStatus==='SCAN_QR_CODE'?'Atualizar QR Code':'Gerar QR Code'}</button>}{waError&&<p className="security-note" style={{color:'#b45309'}}><AlertCircle size={15}/>{waError}</p>}<p className="security-note"><ShieldCheck size={15}/> A conexão é consultada automaticamente. Ao desconectar, a autenticação atual é encerrada para permitir parear outro número.</p></div><div className="panel channel-info"><h3>Configuração do canal</h3><div className="info-row"><span>Provedor</span><b>WAHA · NOWEB</b></div><div className="info-row"><span>Sessão</span><b>BOTMG principal</b></div><div className="info-row"><span>Status real</span><b>{waStatus}</b></div><div className="info-row"><span>Conta</span><b>{waMe?.id?.replace('@c.us','') || 'Aguardando pareamento'}</b></div><div className="info-callout"><AlertCircle size={17}/><span>Quando estiver desconectado, gere o QR Code e leia pelo WhatsApp do número que deseja utilizar. O painel atualiza o status automaticamente.</span></div></div></div></section>
    return <section className="page-content"><div className="section-head"><div><div className="eyebrow">PERSONALIZAÇÃO</div><h2>Seu espaço, suas configurações.</h2><p>Defina como o BOTMG deve se comportar.</p></div></div><div className="settings-layout"><aside className="settings-menu">{(['Geral','Atendimento','Notificações','Segurança'] as const).map(tab=><button key={tab} className={settingsTab===tab?'selected':''} onClick={()=>setSettingsTab(tab)}>{tab==='Geral'?<SlidersHorizontal size={16}/>:tab==='Atendimento'?<MessageCircle size={16}/>:tab==='Notificações'?<Bell size={16}/>:<ShieldCheck size={16}/>} {tab}</button>)}</aside><div className="panel settings-panel">{settingsTab==='Segurança'?<><h3>Contatos bloqueados</h3><p className="settings-desc">Números adicionados aqui não receberão respostas de comandos, fluxos ou automações do BOTMG.</p><div className="blocked-number-entry"><label className="field-label">Número do WhatsApp<input value={blockedNumberInput} onChange={e=>setBlockedNumberInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addBlockedNumber()}}} placeholder="Ex.: 5511999999999"/></label><button type="button" className="btn primary small" onClick={addBlockedNumber}><Plus size={15}/> Acrescentar número</button></div><div className="blocked-number-list">{(automationSettings.blocked_numbers||[]).length===0?<p className="muted">Nenhum número bloqueado.</p>:(automationSettings.blocked_numbers||[]).map(number=><div className="blocked-number-item" key={number}><span className="blocked-number-value"><ShieldCheck size={15}/><b>{number}</b></span><button type="button" className="blocked-number-remove" onClick={()=>setAutomationSettings(v=>({...v,blocked_numbers:(v.blocked_numbers||[]).filter(n=>n!==number)}))}>Desbloquear</button></div>)}</div><div className="settings-footer"><button type="button" className="btn primary small" disabled={savingBlockedNumbers||!backendReady} onClick={async()=>{if(!backendReady||!waAccessCode){notify('Aguarde a conexão com o banco BOTMG.');return}if(savingBlockedNumbers)return;setSavingBlockedNumbers(true);const expectedNumbers=Array.from(new Set((automationSettings.blocked_numbers||[]).map(number=>String(number).replace(/\D/g,'')).filter(number=>number.length>=8&&number.length<=15))).sort();const settingsToSave={mode:'automatic',...automationSettings,blocked_numbers:expectedNumbers,reply_unknown:false};try{await persistBotData({settings:settingsToSave});const check=await fetch('/api/botmg/snapshot',{cache:'no-store',headers:{'X-BOTMG-Access':waAccessCode}});const snapshot=await check.json() as {settings?:{blocked_numbers?:string[]};error?:string};if(!check.ok)throw new Error(snapshot.error||'Não foi possível confirmar a gravação no banco.');const savedNumbers=Array.from(new Set((snapshot.settings?.blocked_numbers||[]).map(number=>String(number).replace(/\D/g,'')))).sort();if(JSON.stringify(savedNumbers)!==JSON.stringify(expectedNumbers))throw new Error('O banco não confirmou todos os números. Nada será marcado como salvo; tente novamente.');const confirmedSettings={...automationSettings,blocked_numbers:savedNumbers};automationSettingsRef.current=confirmedSettings;setAutomationSettings(confirmedSettings);setWaError('');notify('Confirmado: todos os '+savedNumbers.length+' números estão gravados no banco.')}catch(e){const message=e instanceof Error?e.message:'Falha ao salvar a lista.';setWaError(message);notify('Não foi possível confirmar o salvamento: '+message)}finally{setSavingBlockedNumbers(false)}}}>{savingBlockedNumbers?'Salvando...':'Salvar alterações'}</button></div></>:settingsTab==='Geral'?<><h3>Preferências gerais</h3><p className="settings-desc">Ajuste as opções principais da sua operação.</p><div className="setting-row"><div><b>Fluxos do Typebot</b><p>Permitir ou pausar respostas automáticas dos fluxos publicados, sem afetar os comandos.</p></div><button className={"switch "+(automationSettings.flows_enabled?"on":"")} onClick={()=>setAutomationSettings(v=>({...v,flows_enabled:!v.flows_enabled}))} aria-pressed={automationSettings.flows_enabled}><i/></button></div><div className="setting-row"><div><b>Comandos automáticos</b><p>Permitir ou pausar os comandos configurados, inclusive nos grupos autorizados.</p></div><button className={"switch "+(automationSettings.commands_enabled?"on":"")} onClick={()=>setAutomationSettings(v=>({...v,commands_enabled:!v.commands_enabled}))} aria-pressed={automationSettings.commands_enabled}><i/></button></div>{([{key:'welcome',name:'Mensagem de boas-vindas',desc:'Receber novos contatos com uma mensagem automática.'},{key:'away',name:'Mensagem de ausência',desc:'Responder quando sua equipe estiver indisponível.'},{key:'notifications',name:'Notificações do sistema',desc:'Receber alertas sobre eventos importantes.'},{key:'saveContacts',name:'Salvar novos contatos',desc:'Adicionar contatos que iniciarem uma conversa.'}] as const).map(s=><div className="setting-row" key={s.key}><div><b>{s.name}</b><p>{s.desc}</p></div><button className={'switch '+(settings[s.key]?'on':'')} onClick={()=>setSettings(v=>({...v,[s.key]:!v[s.key]}))}><i/></button></div>)}</>:<><h3>{settingsTab}</h3><p className="settings-desc">As opções desta seção serão configuradas aqui em uma próxima etapa.</p></>}{settingsTab!=='Segurança'&&<div className="settings-footer"><span className="muted"><ShieldCheck size={14}/> Preferências do BOTMG</span><button type="button" className="btn primary small" disabled={savingPreferences||!backendReady} onClick={async()=>{if(savingPreferences)return;setSavingPreferences(true);try{const serialized=JSON.stringify(settings);localStorage.setItem('botmg-local-preferences-v2',serialized);const saved=localStorage.getItem('botmg-local-preferences-v2');if(saved!==serialized)throw new Error('O navegador não confirmou a gravação das preferências. Verifique o armazenamento do navegador.');notify('Preferências gravadas e conferidas neste navegador.')}catch(error){notify(error instanceof Error?error.message:'Não foi possível salvar as preferências.')}finally{setSavingPreferences(false)}}}>{savingPreferences?<><span className="button-spinner"/>Salvando...</>:'Salvar alterações'}</button></div>}</div></div></section>
  }
  if(!waAccessCode) return <LoginScreen onLogin={session=>setWaAccessCode(session.access_token)}/>
  return <div className={'app-shell '+(sidebarCollapsed?'sidebar-collapsed':'')}><aside className="sidebar"><div className="brand"><div className="brand-mark"><Bot size={23}/></div><div className="brand-name">BOT<span>MG</span><small>CONVERSATION OS</small></div></div><div className="nav-scroll"><div className="nav-group">{nav.map(n=>{const Icon=n.icon;return <button key={n.name} title={sidebarCollapsed?sectionLabel[n.name]:undefined} className={'nav-item '+(active===n.name?'active':'')} onClick={()=>setActive(n.name)}><Icon size={18}/><span>{sectionLabel[n.name]}</span>{n.name==='WhatsApp'&&<i className="nav-indicator"/>}{n.name==='Comandos'&&<span className="nav-count">{commands.length}</span>}</button>})}</div></div><button className="sidebar-toggle" onClick={()=>setSidebarCollapsed(v=>!v)} title={sidebarCollapsed?'Expandir menu':'Recolher menu'} aria-label={sidebarCollapsed?'Expandir menu':'Recolher menu'}>{sidebarCollapsed?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}</button></aside><main className="main-area"><header className="topbar"><div className="breadcrumbs"><b>{title}</b></div><div className="top-actions"><button className={'bot-power-toggle '+(automationSettings.automation_enabled?'is-on':'is-off')} onClick={()=>setAutomationSettings(v=>({...v,automation_enabled:!v.automation_enabled}))} aria-pressed={automationSettings.automation_enabled} title={automationSettings.automation_enabled?'Pausar respostas automáticas':'Ativar respostas automáticas'}><i/>{automationSettings.automation_enabled?'BOT ativo':'BOT pausado'}</button><button className="theme-toggle" onClick={()=>setTheme(v=>v==='light'?'dark':'light')} aria-label={theme==='light'?'Ativar tema escuro':'Ativar tema claro'} title={theme==='light'?'Ativar tema escuro':'Ativar tema claro'}>{theme==='light'?<Moon size={17}/>:<Sun size={17}/>}<span>{theme==='light'?'Tema escuro':'Tema claro'}</span></button></div></header><div className={'main-scroll '+(active==='Typebot'?'typebot-screen':'')}><div className="page-heading"><div>{active==='Typebot'?<h1 className="typebot-page-title">Typebot</h1>:<><h1>{title}</h1><p>{subtitle[active]}</p></>}</div>{active==='Visão geral'&&<button className="btn primary" onClick={()=>setActive('Typebot')}><Plus size={16}/> Criar automação</button>}</div>{page()}<footer className="footer"><span>BOTMG <b>•</b> Conversation OS</span><span>Feito para conversas extraordinárias.</span></footer></div></main>{deleteConfirmation&&<div className="modal-backdrop" onClick={()=>setDeleteConfirmation(null)}><div className="modal delete-confirm-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h3>Confirmar exclusão</h3><p>Tem certeza de que deseja apagar <b>{deleteConfirmation.name}</b>?</p></div><button className="icon-btn" aria-label="Fechar" onClick={()=>setDeleteConfirmation(null)}><X size={18}/></button></div><div className="modal-actions"><button className="btn outline" onClick={()=>setDeleteConfirmation(null)}>Cancelar</button><button className="btn primary" onClick={()=>{const action=deleteConfirmation.onConfirm;setDeleteConfirmation(null);void action()}}>Confirmar exclusão</button></div></div></div>}{modal&&<div className="modal-backdrop" onClick={()=>setModal(false)}><div className="modal command-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h3>{editingCommandId===null?'Novo comando':'Editar comando'}</h3><p>Configure o gatilho e a resposta automática.</p></div><button className="icon-btn" onClick={()=>{setModal(false);resetCommandForm()}}><X size={18}/></button></div><div className="command-fields"><label>Nome do comando<input placeholder="Ex.: GOAT" value={newTitle} onChange={e=>setNewTitle(e.target.value)}/></label><label>Gatilho<input placeholder="Ex.: #goat" value={newCmd} onChange={e=>setNewCmd(e.target.value)}/></label><label>Tipo de gatilho<PanelSelect value={triggerType} onChange={setTriggerType} options={['Palavra ou mensagem exata','Contém uma palavra','Começa com','Comando'].map(v=>({value:v,label:v}))}/></label><label>Tempo de resposta (exibe escrevendo)<PanelSelect value={responseTime} onChange={setResponseTime} options={['Imediato','1 segundo','2 segundos','3 segundos','4 segundos','5 segundos','6 segundos','7 segundos','8 segundos','9 segundos','10 segundos'].map(v=>({value:v,label:v}))}/></label></div><section className="command-groups-section">
  <div className="command-groups-heading"><div><b>Grupos autorizados</b><small>Com grupos marcados, responde somente neles (não em conversas privadas). Sem seleção, responde apenas no privado. Ative também “Grupos do WhatsApp” nas configurações do Typebot.</small></div>
    <button type="button" className="command-groups-refresh" onClick={()=>void loadWhatsAppGroups()} disabled={groupsLoading}>{groupsLoading?'Carregando...':'↻ Atualizar'}</button>
  </div>
  <div className="command-groups-search"><Search size={14}/><input aria-label="Buscar grupo" placeholder="Buscar grupo do WhatsApp..." value={groupSearch} onChange={e=>setGroupSearch(e.target.value)}/></div>
  <div className="command-groups-list">
    {groupsLoading&&whatsappGroups.length===0?<p className="command-groups-empty">Buscando grupos do WhatsApp...</p>
    :whatsappGroups.filter(g=>g.name.toLowerCase().includes(groupSearch.toLowerCase())).length===0?<p className="command-groups-empty">{groupsError|| (connected?'Nenhum grupo encontrado.':'Conecte o WhatsApp para carregar seus grupos.')}</p>
    :whatsappGroups.filter(g=>g.name.toLowerCase().includes(groupSearch.toLowerCase())).map(g=><label className="command-group-option" key={g.id}><input type="checkbox" checked={selectedCommandGroups.includes(g.id)} onChange={e=>setSelectedCommandGroups(v=>e.target.checked?[...v,g.id]:v.filter(id=>id!==g.id))}/><span>{g.name||'Grupo sem nome'}</span></label>)}
  </div>
  <div className="command-groups-foot">{selectedCommandGroups.length} grupo(s) selecionado(s) · {whatsappGroups.length} grupo(s) encontrados</div>
  {groupsError&&<small className="command-groups-error">{groupsError}</small>}
</section><label>Resposta em texto / legenda da imagem<textarea rows={5} placeholder="Digite a mensagem que será enviada quando o comando for acionado..." value={responseText} onChange={e=>setResponseText(e.target.value)}/></label><label>Imagem (opcional)<div className="upload-dropzone" onDragOver={e=>{e.preventDefault();e.currentTarget.classList.add('drag-over')}} onDragLeave={e=>e.currentTarget.classList.remove('drag-over')} onDrop={e=>{e.preventDefault();e.currentTarget.classList.remove('drag-over');const f=e.dataTransfer.files?.[0];if(f&&f.type.startsWith('image/'))void processCommandImage(f)}}><input className="upload-hidden-input" type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0]||null;if(f)void processCommandImage(f)}}/><UploadCloud size={25}/><b>Arraste uma imagem até aqui</b><span>ou clique para escolher um arquivo do computador</span><small>Imagens de qualquer dimensão</small></div>{processingCommandImage&&<small className="selected-file">Preparando imagem para salvar...</small>}{commandImage&&<small className="selected-file">{commandImage.name}</small>}{commandImageData&&!commandImage&&<small className="selected-file">Imagem já cadastrada</small>}</label><label className="command-active"><input type="checkbox" checked={commandEnabled} onChange={e=>setCommandEnabled(e.target.checked)}/> Comando ativo</label><div className="modal-actions"><button className="btn outline" onClick={()=>{setModal(false);resetCommandForm()}}>Cancelar</button><button className="btn primary" onClick={addCommand} disabled={savingCommand||processingCommandImage||!backendReady}><CheckCircle2 size={15}/> {savingCommand?'Salvando...':editingCommandId===null?'Salvar comando':'Salvar alterações'}</button></div></div></div>}{readyModal&&<div className="modal-backdrop" onClick={()=>{setReadyModal(false);setEditingReadyId(null)}}><div className="modal command-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h3>{editingReadyId?'Editar mensagem pronta':'Nova mensagem pronta'}</h3><p>Somente texto. Para imagem ou vídeo, use Templates.</p></div><button className="icon-btn" onClick={()=>{setReadyModal(false);setEditingReadyId(null)}}><X size={18}/></button></div><label>Nome<input value={readyName} onChange={e=>setReadyName(e.target.value)} placeholder="Ex.: Pix"/></label><label>Texto da mensagem<textarea rows={6} value={readyText} onChange={e=>setReadyText(e.target.value)} placeholder="Digite a mensagem que será enviada..."/></label><div className="modal-actions"><button className="btn outline" onClick={()=>{setReadyModal(false);setEditingReadyId(null)}}>Cancelar</button><button className="btn primary" onClick={saveReadyMessage}><CheckCircle2 size={15}/> {editingReadyId?'Salvar alterações':'Salvar mensagem'}</button></div></div></div>}{templateModal&&<div className="modal-backdrop" onClick={()=>{setEditingTemplateId(null);setTemplateModal(false)}}><div className="modal command-modal template-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h3>{editingTemplateId?'Editar modelo':'Novo modelo de mensagem'}</h3><p>Salve uma imagem com a legenda para reutilizar nos fluxos.</p></div><button className="icon-btn" onClick={()=>setTemplateModal(false)}><X size={18}/></button></div><label>Nome do modelo<input value={templateName} onChange={e=>setTemplateName(e.target.value)} placeholder="Ex.: Divulgação de oferta"/></label><label>Legenda<textarea rows={5} value={templateCaption} onChange={e=>setTemplateCaption(e.target.value)} placeholder="Escreva a legenda que acompanhará a imagem..."/></label><label>Imagem (opcional)<div className="upload-dropzone" onDragOver={e=>{e.preventDefault();e.currentTarget.classList.add('drag-over')}} onDragLeave={e=>e.currentTarget.classList.remove('drag-over')} onDrop={e=>{e.preventDefault();e.currentTarget.classList.remove('drag-over');const file=e.dataTransfer.files?.[0];if(file&&file.type.startsWith('image/')){setTemplateImageName(file.name);const reader=new FileReader();reader.onload=()=>setTemplateImage(String(reader.result||''));reader.readAsDataURL(file)}}}><input className="upload-hidden-input" type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];if(!file)return;setTemplateImageName(file.name);const reader=new FileReader();reader.onload=()=>setTemplateImage(String(reader.result||''));reader.readAsDataURL(file)}}/><UploadCloud size={25}/><b>Arraste uma imagem até aqui</b><span>ou clique para escolher um arquivo do computador</span><small>Imagens de qualquer dimensão</small></div>{templateImageName&&<small className="selected-file">{templateImageName}</small>}</label>{templateImage&&<img className="template-upload-preview" src={templateImage} alt="Prévia da imagem selecionada"/>}<div className="modal-actions"><button className="btn outline" onClick={()=>setTemplateModal(false)}>Cancelar</button><button className="btn primary" onClick={saveMessageTemplate}><CheckCircle2 size={15}/> {editingTemplateId?'Salvar alterações':'Salvar modelo'}</button></div></div></div>}{!waAccessCode&&<div className="modal-backdrop access-gate"><form className="modal access-gate-modal" onSubmit={e=>{e.preventDefault();const code=accessCodeInput.trim();if(!code)return;setAccessCodeSaving(true);localStorage.setItem('botmg-wa-access',code);sessionStorage.setItem('botmg-wa-access',code);setWaAccessCode(code);setAccessCodeInput('');setAccessCodeSaving(false)}}><div className="modal-head"><div><h3>Conectar seus dados BOTMG</h3><p>Informe o código de acesso do BOTMG uma vez neste aparelho. Seus comandos, fluxos e configurações serão carregados do banco compartilhado.</p></div><ShieldCheck size={22}/></div><label className="field-label">Código de acesso<input type="password" autoComplete="current-password" value={accessCodeInput} onChange={e=>setAccessCodeInput(e.target.value)} placeholder="Digite seu código BOTMG" required/></label><div className="modal-actions"><button className="btn primary" type="submit" disabled={accessCodeSaving||!accessCodeInput.trim()}>{accessCodeSaving?'Conectando...':'Conectar e sincronizar'}</button></div></form></div>}{toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}</div>
}

type BlockType = 'Mensagem'|'Mensagem pronta'|'Modelo de mensagem'|'Botões'|'Menu / Lista'|'Imagem'|'Vídeo'|'Áudio'|'Arquivo'|'Link'|'Copiar texto'|'Espera'
type FlowAction = 'block'|'url'|'whatsapp'|'pix'|'end'
type FlowOption = {id:string;label:string;action:FlowAction;targetBlockId?:number;url?:string;phone?:string;pixKey?:string}
type FlowBlock = {id:number;type:BlockType;x:number;y:number;title:string;body:string;templateId?:string;options?:FlowOption[];isStart?:boolean;waitSeconds?:number;listButton?:string;listHeader?:string;copyDescription?:string;copyCode?:string;copyButtonText?:string;mediaData?:string;mediaUrl?:string;mediaName?:string;mediaMimeType?:string}
// Login do painel (Supabase Auth, e-mail e senha). O token fica no navegador e é renovado sozinho.
const BOTMG_SUPABASE_URL = String(import.meta.env.VITE_BOTMG_SUPABASE_URL || '').replace(/\/+$/,'')
const BOTMG_SUPABASE_ANON_KEY = String(import.meta.env.VITE_BOTMG_SUPABASE_ANON_KEY || '')
type StoredSession = {access_token:string;refresh_token:string;expires_at:number}
function readStoredSession():StoredSession|null {
  try { const raw = localStorage.getItem('botmg-session'); return raw ? JSON.parse(raw) as StoredSession : null } catch { return null }
}
function writeStoredSession(session:StoredSession|null) {
  try { if (session) localStorage.setItem('botmg-session', JSON.stringify(session)); else localStorage.removeItem('botmg-session') } catch {}
}
async function requestSupabaseToken(body:Record<string,string>, grant:'password'|'refresh_token'):Promise<StoredSession> {
  const response = await fetch(`${BOTMG_SUPABASE_URL}/auth/v1/token?grant_type=${grant}`, {
    method:'POST',
    headers:{'Content-Type':'application/json', apikey: BOTMG_SUPABASE_ANON_KEY},
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({})) as {access_token?:string;refresh_token?:string;expires_in?:number;error_description?:string;msg?:string;message?:string}
  if (!response.ok || !data.access_token || !data.refresh_token) {
    throw new Error(data.error_description || data.msg || data.message || 'E-mail ou senha inválidos.')
  }
  return {access_token:data.access_token, refresh_token:data.refresh_token, expires_at: Math.floor(Date.now()/1000) + Number(data.expires_in || 3600)}
}
// Link de recuperação de senha do Supabase: chega com os tokens no #hash da URL.
function readRecoverySession():StoredSession|null {
  try {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const access = params.get('access_token')
    const refresh = params.get('refresh_token')
    if (params.get('type') !== 'recovery' || !access || !refresh) return null
    return {access_token: access, refresh_token: refresh, expires_at: Math.floor(Date.now()/1000) + Number(params.get('expires_in') || 3600)}
  } catch { return null }
}
function LoginScreen({onLogin}:{onLogin:(session:StoredSession)=>void}) {
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [recovery] = useState<StoredSession|null>(() => readRecoverySession())
  const [newPassword,setNewPassword] = useState('')
  const [confirmPassword,setConfirmPassword] = useState('')
  const submit = async (event:React.FormEvent) => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const session = await requestSupabaseToken({email:email.trim(), password}, 'password')
      writeStoredSession(session)
      onLogin(session)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.')
    } finally {
      setBusy(false)
    }
  }
  const saveNewPassword = async (event:React.FormEvent) => {
    event.preventDefault()
    if (!recovery) return
    if (newPassword.length < 8) { setError('A senha precisa ter pelo menos 8 caracteres.'); return }
    if (newPassword !== confirmPassword) { setError('As duas senhas não são iguais.'); return }
    setBusy(true); setError('')
    try {
      const response = await fetch(`${BOTMG_SUPABASE_URL}/auth/v1/user`, {
        method:'PUT',
        headers:{'Content-Type':'application/json', apikey: BOTMG_SUPABASE_ANON_KEY, Authorization:`Bearer ${recovery.access_token}`},
        body: JSON.stringify({password:newPassword}),
      })
      const data = await response.json().catch(() => ({})) as {error_description?:string;msg?:string;message?:string}
      if (!response.ok) throw new Error(data.error_description || data.msg || data.message || 'Não foi possível salvar a nova senha. Peça um novo link de recuperação.')
      writeStoredSession(recovery)
      window.history.replaceState(null, '', window.location.pathname)
      onLogin(recovery)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a nova senha.')
    } finally {
      setBusy(false)
    }
  }
  if (recovery) return <div className="login-screen"><form className="login-card panel" onSubmit={saveNewPassword}>
    <div className="login-brand"><Bot size={22}/> <b>BOTMG</b></div>
    <h2>Definir nova senha</h2>
    <label className="field-label">Nova senha<input type="password" autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required minLength={8}/></label>
    <label className="field-label">Repita a senha<input type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required minLength={8}/></label>
    {error&&<p className="login-error">{error}</p>}
    <button className="btn primary" type="submit" disabled={busy}>{busy?'Salvando...':'Salvar senha e entrar'}</button>
  </form></div>
  return <div className="login-screen"><form className="login-card panel" onSubmit={submit}>
    <div className="login-brand"><Bot size={22}/> <b>BOTMG</b></div>
    <h2>Entrar no painel</h2>
    <label className="field-label">E-mail<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
    <label className="field-label">Senha<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>
    {error&&<p className="login-error">{error}</p>}
    <button className="btn primary" type="submit" disabled={busy}>{busy?'Entrando...':'Entrar'}</button>
  </form></div>
}
function PanelSelect({value,onChange,options}:{value:string;onChange:(value:string)=>void;options:{value:string;label:string}[]}) {
  const [open,setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => { if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  const selected = options.find(option => option.value === value)
  return <div className="panel-select" ref={ref}>
    <button type="button" className="panel-select-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(v => !v)}><span>{selected ? selected.label : 'Selecione...'}</span><ChevronDown size={15}/></button>
    {open && <ul className="panel-select-menu" role="listbox">{options.map(option => <li key={option.value} role="option" aria-selected={option.value === value} className={'panel-select-option' + (option.value === value ? ' active' : '')} onMouseDown={event => { event.preventDefault(); onChange(option.value); setOpen(false) }}>{option.label}</li>)}</ul>}
  </div>
}
const blockTypes:BlockType[]=['Mensagem','Mensagem pronta','Modelo de mensagem','Botões','Menu / Lista','Imagem','Vídeo','Áudio','Arquivo','Link','Copiar texto','Espera']
const blockIcons:Record<BlockType,string>={'Mensagem':'💬','Mensagem pronta':'⚡','Modelo de mensagem':'🖼️','Botões':'▤','Menu / Lista':'☷','Imagem':'▧','Vídeo':'▷','Áudio':'♫','Arquivo':'▤','Link':'↗','Copiar texto':'▣','Espera':'◷'}
const TRIAL_PRESET:Partial<FlowBlock>={title:'Teste grátis',body:'Clique no link abaixo para gerar seu teste grátis.'}
const pickerItems:{key:string;type:BlockType;label:string;icon:string;preset?:Partial<FlowBlock>}[]=(()=>{const base=(t:BlockType)=>({key:t,type:t,label:t==='Modelo de mensagem'?'Template':t==='Botões'?'Botões rápidos':t,icon:blockIcons[t]});return blockTypes.flatMap(t=>t==='Link'?[base(t),{key:'Teste grátis',type:'Link' as BlockType,label:'Teste grátis',icon:'🎁',preset:TRIAL_PRESET}]:[base(t)])})()
function TypebotBuilder({notify,templates,accessCode,serverFlows,automationSettings,onAutomationSettingsChange}:{notify:(s:string)=>void;templates:MessageTemplate[];accessCode:string;serverFlows:{id:string;name:string;flow_data:{blocks?:FlowBlock[];connections?:{from:number;to:number}[];triggers?:string[]};status:string}[];automationSettings:AutomationSettings;onAutomationSettingsChange:(settings:AutomationSettings)=>void}) {
 const defaultBlocks:FlowBlock[]=[
  {id:1,type:'Mensagem',x:160,y:100,title:'Boas-vindas',body:'Olá! Que bom ter você por aqui. Como podemos ajudar?',isStart:true},
  {id:2,type:'Menu / Lista',x:520,y:100,title:'Iniciar atendimento',body:'Como podemos ajudar? Toque em Iniciar atendimento para ver as opções.',options:[
   {id:'teste_gratis',label:'Teste grátis',action:'block',targetBlockId:3},
   {id:'renovar_ativar',label:'Renovar ou ativar',action:'block',targetBlockId:4},
   {id:'planos',label:'Planos',action:'block',targetBlockId:5},
   {id:'suporte',label:'Suporte',action:'block',targetBlockId:6},
   {id:'chave_pix',label:'Chave Pix',action:'block',targetBlockId:7}
  ]},
  {id:3,type:'Mensagem',x:900,y:0,title:'Teste grátis',body:'Você selecionou Teste grátis. Vamos configurar esta etapa em seguida.'},
  {id:4,type:'Mensagem',x:900,y:190,title:'Renovar ou ativar',body:'Você selecionou Renovar ou ativar. Vamos configurar esta etapa em seguida.'},
  {id:5,type:'Mensagem',x:900,y:380,title:'Planos',body:'Você selecionou Planos. Vamos configurar esta etapa em seguida.'},
  {id:6,type:'Mensagem',x:900,y:570,title:'Suporte',body:'Você selecionou Suporte. Vamos configurar esta etapa em seguida.'},
  {id:7,type:'Mensagem',x:900,y:760,title:'Chave Pix',body:'Você selecionou Chave Pix. Vamos configurar esta etapa em seguida.'}
 ]
 const [flowId,setFlowId]=useState('botmg-main-flow')
 const [flowList,setFlowList]=useState(serverFlows)
 const [blocks,setBlocks]=useState<FlowBlock[]>(()=>{try{const v=localStorage.getItem('botmg-typebot-blocks');return v?JSON.parse(v) as FlowBlock[]:defaultBlocks}catch{return defaultBlocks}})
 const [connections,setConnections]=useState<{from:number;to:number}[]>(()=>{try{return JSON.parse(localStorage.getItem('botmg-typebot-connections')||'[{\"from\":1,\"to\":2}]') as {from:number;to:number}[]}catch{return [{from:1,to:2}]}})
 const [selected,setSelected]=useState<number>(1)
 const [dragType,setDragType]=useState<BlockType|null>(null)
 const [dragging,setDragging]=useState<{id:number;dx:number;dy:number}|null>(null)
 const [dragAllEnabled,setDragAllEnabled]=useState(false)
 const [draggingAll,setDraggingAll]=useState<{pointerId:number;startX:number;startY:number;origin:FlowBlock[]}|null>(null)
 const [connecting,setConnecting]=useState<number|null>(null)
 const [connectingOption,setConnectingOption]=useState<{sourceId:number;optionId:string}|null>(null)
 const [wirePointer,setWirePointer]=useState<{x:number;y:number}|null>(null)
 const [showPalette,setShowPalette]=useState(false)
 const [blockPicker,setBlockPicker]=useState<{sourceId?:number;optionIndex?:number}|null>(null)
 const [connectionInsert,setConnectionInsert]=useState<{from:number;to:number}|null>(null)
 const [flowTitle,setFlowTitle]=useState(()=>localStorage.getItem('botmg-typebot-title')||'Atendimento automático BOTMG')
 const [flowTriggers,setFlowTriggers]=useState<string[]>([])
 const [flowTriggerDraft,setFlowTriggerDraft]=useState('')
 const [savingFlowSettings,setSavingFlowSettings]=useState(false)
 const [savingFlow,setSavingFlow]=useState(false)
 const [flowSettingsOpen,setFlowSettingsOpen]=useState(false)
 const [flowSettingsDraft,setFlowSettingsDraft]=useState<AutomationSettings>(automationSettings)
 const [pendingDelete,setPendingDelete]=useState<{name:string;action:()=>void}|null>(null)
 const askDelete=(name:string,action:()=>void|Promise<void>)=>setPendingDelete({name,action})
 useEffect(()=>{
  setFlowList(serverFlows)
  if(!serverFlows.length)return
  const chosen=serverFlows.find(flow=>flow.id===flowId)||serverFlows.find(flow=>flow.status==='active')||serverFlows[0]
  if(!chosen)return
  setFlowId(chosen.id)
  const loadedBlocks=Array.isArray(chosen.flow_data?.blocks)&&chosen.flow_data.blocks.length?chosen.flow_data.blocks:defaultBlocks
  const normalizedBlocks=normalizeFlowBlocks(loadedBlocks.some(b=>b.isStart)?loadedBlocks:loadedBlocks.map((b,i)=>({...b,isStart:i===0})))
  setBlocks(normalizedBlocks)
  setConnections(Array.isArray(chosen.flow_data?.connections)?chosen.flow_data.connections:[])
  const loadedTriggers=Array.isArray(chosen.flow_data?.triggers)?chosen.flow_data.triggers:[]
  setFlowTriggers(loadedTriggers)
  setFlowTriggerDraft(loadedTriggers.join('\n'))
  setFlowTitle(chosen.name||'Fluxo de atendimento')
  setSaved(true)
 },[serverFlows])
 const [saved,setSaved]=useState(true)
 const [zoom,setZoom]=useState(100)
 const [canvasExpanded,setCanvasExpanded]=useState(()=>localStorage.getItem('botmg-canvas-expanded')==='true')
 useEffect(()=>{localStorage.setItem('botmg-canvas-expanded',String(canvasExpanded))},[canvasExpanded])
 const [testing,setTesting]=useState(false)
 const [testBlockId,setTestBlockId]=useState<number|null>(null)
 const [testEnded,setTestEnded]=useState(false)
 const [testLog,setTestLog]=useState<string[]>([])
 const canvasRef=useRef<HTMLDivElement>(null)
 const panRef=useRef<{pointerId:number;clientX:number;clientY:number;scrollLeft:number;scrollTop:number}|null>(null)
 const current=blocks.find(b=>b.id===selected)
 const isChoice=(b:FlowBlock)=>b.type==='Menu / Lista'||b.type==='Botões'
 const optionsOf=(b:FlowBlock):FlowOption[]=>{
  if(Array.isArray(b.options)&&b.options.length)return b.options
  const labels=(b.body||'').split('\n').map(v=>v.trim()).filter(Boolean)
  return labels.map((label,i)=>({id:'opt-'+i,label,action:'block' as FlowAction}))
 }
 const markChanged=()=>setSaved(false)
 const update=(patch:Partial<FlowBlock>)=>{setBlocks(v=>v.map(b=>b.id===selected?{...b,...patch}:b));markChanged()}
 const updateOption=(index:number,patch:Partial<FlowOption>)=>{
  if(!current)return
  const normalizedPatch={...patch}
  if(patch.targetBlockId!==undefined)normalizedPatch.targetBlockId=Number(patch.targetBlockId)
  const opts=optionsOf(current).map((o,i)=>i===index?{...o,...normalizedPatch}:o)
  update({options:opts})
 }
 const normalizeFlowBlocks=(items:FlowBlock[])=>items.map(block=>{const options=Array.isArray(block.options)?block.options.map(option=>({...option,targetBlockId:option.targetBlockId==null?undefined:Number(option.targetBlockId)})):block.options;const legacyTest=['Teste automático','Teste GOAT','Teste P2Cine','Teste NIX'].includes(String(block.type));const baseType=legacyTest?'Mensagem':block.type;return {...block,options,type:baseType==='Botões'&&Array.isArray(options)&&options.length>3?'Menu / Lista':baseType}})
 const makeBlock=(type:BlockType,x:number,y:number,id=Date.now()+Math.floor(Math.random()*1000),preset?:Partial<FlowBlock>):FlowBlock=>{
  const body=type==='Menu / Lista'?'Consultar planos\nFalar com suporte':type==='Botões'?'Sim\nNão':type==='Espera'?' ':type==='Modelo de mensagem'?'Selecione um modelo salvo.':type==='Copiar texto'?'':'Digite o conteúdo desta etapa.'
  const labels=body.split('\n').filter(Boolean)
  const options=type==='Menu / Lista'||type==='Botões'?labels.map((label,i)=>({id:'opt-'+i,label,action:'block' as FlowAction})):undefined
  return {id,type,x,y,title:type==='Espera'?'':type,body:type==='Espera'||type==='Copiar texto'?'':body,options,...(type==='Espera'?{waitSeconds:5}:{}),...(type==='Copiar texto'?{title:'Copiar texto',copyDescription:'',copyCode:'',copyButtonText:'Copiar chave Pix'}:{}),...(preset||{})}
 }
 const addBlock=(type:BlockType,x?:number,y?:number,preset?:Partial<FlowBlock>)=>{
  const el=canvasRef.current;const scale=zoom/100
  const px=x??(el?(el.scrollLeft+el.clientWidth/2)/scale-110:220)
  const py=y??(el?(el.scrollTop+el.clientHeight/2)/scale-80:220)
  const block=makeBlock(type,Math.max(20,px),Math.max(20,py),undefined,preset)
  setBlocks(v=>[...v,block]);setSelected(block.id);setBlockPicker(null);markChanged()
 }
 const addBlockFrom=(sourceId:number,type:BlockType,optionIndex?:number,preset?:Partial<FlowBlock>)=>{
  const source=blocks.find(b=>b.id===sourceId);if(!source)return
  const id=Date.now()+Math.floor(Math.random()*1000)
  const existingOption=optionIndex!==undefined?optionsOf(source)[optionIndex]:undefined
  const previousTarget=existingOption?.action==='block'?existingOption.targetBlockId:undefined
  const target=previousTarget!==undefined?blocks.find(b=>b.id===previousTarget):undefined
  const x=target?Math.max(source.x+240,Math.round((source.x+210+target.x)/2-105)):source.x+360
  const y=target?Math.max(20,Math.round((source.y+target.y)/2)):source.y+(optionIndex===undefined?190:105+optionIndex*155)
  const block=makeBlock(type,x,y,id,preset)
  setBlocks(v=>[...v,block])
  if(optionIndex!==undefined){
   const opts=optionsOf(source).map((o,i)=>i===optionIndex?{...o,action:'block' as FlowAction,targetBlockId:id}:o)
   setBlocks(v=>v.map(b=>b.id===sourceId?{...b,options:opts}:b))
   if(previousTarget!==undefined)setConnections(v=>[...v.filter(c=>c.from!==id),{from:id,to:previousTarget}])
  }else{
   const previousTarget=connections.find(c=>c.from===sourceId)?.to
   setConnections(v=>[...v.filter(c=>c.from!==sourceId),{from:sourceId,to:id},...(previousTarget!==undefined?[{from:id,to:previousTarget}]:[])])
  }
  setSelected(id);setBlockPicker(null);markChanged()
 }
 const insertBlockOnConnection=(from:number,to:number,type:BlockType)=>{const source=blocks.find(b=>b.id===from),target=blocks.find(b=>b.id===to);if(!source||!target)return;const id=Date.now()+Math.floor(Math.random()*1000);const block=makeBlock(type,Math.max(20,Math.round((source.x+(source.isStart?224:210)+target.x)/2-105)),Math.max(20,Math.round((source.y+target.y)/2)),id);setBlocks(v=>[...v,block]);setConnections(v=>[...v.filter(c=>!(c.from===from&&c.to===to)),{from,to:id},{from:id,to}]);setSelected(id);setConnectionInsert(null);markChanged();notify('Novo bloco inserido entre as duas etapas.')}
 const setAsStart=(id:number)=>{setBlocks(v=>v.map(b=>({...b,isStart:b.id===id})));setSelected(id);markChanged();notify('Bloco definido como início do fluxo.')}
 const renderBlockPicker=(sourceId?:number,optionIndex?:number)=><div className="block-picker-menu"><div className="block-picker-title">Adicionar bloco ou comando</div><div className="block-picker-grid">{pickerItems.map(item=><button key={item.key} onClick={e=>{e.stopPropagation();if(sourceId===undefined)addBlock(item.type,undefined,undefined,item.preset);else addBlockFrom(sourceId,item.type,optionIndex,item.preset)}}><span>{item.icon}</span>{item.label}</button>)}</div></div>
 const applyReady=(templateId:string)=>{const t=templates.find(item=>item.id===templateId&&item.category===READY_CATEGORY&&item.status!==false);if(t&&current)update({templateId,body:t.caption,title:t.name});else if(templateId)notify('Esta mensagem pronta está desativada. Ative-a na aba Mensagens prontas para utilizá-la.')}
 const applyTemplate=(templateId:string)=>{const t=templates.find(item=>item.id===templateId);if(t&&current)update({templateId,body:t.caption||t.name,title:t.name})}
 const persistFlowMutation=async(nextBlocks:FlowBlock[],nextConnections:{from:number;to:number}[])=>{
  if(!accessCode)throw new Error('Conecte o acesso do BOTMG antes de excluir itens do fluxo.')
  const currentStatus=flowList.find(flow=>flow.id===flowId)?.status||'draft'
  const response=await fetch('/api/botmg/sync',{method:'POST',headers:{'Content-Type':'application/json','X-BOTMG-Access':accessCode},body:JSON.stringify({flow:{id:flowId,name:flowTitle,description:'',flow_data:{blocks:nextBlocks,connections:nextConnections,triggers:flowTriggers},status:currentStatus}})})
  const data=await response.json() as {error?:string;ok?:boolean}
  if(!response.ok||data.ok!==true)throw new Error(data.error||'Não foi possível confirmar a exclusão do item no Supabase.')
  localStorage.setItem('botmg-typebot-blocks',JSON.stringify(nextBlocks));localStorage.setItem('botmg-typebot-connections',JSON.stringify(nextConnections));localStorage.setItem('botmg-typebot-title',flowTitle)
  setBlocks(nextBlocks);setConnections(nextConnections);setFlowList(v=>v.map(flow=>flow.id===flowId?{...flow,name:flowTitle,status:currentStatus,flow_data:{blocks:nextBlocks,connections:nextConnections,triggers:flowTriggers}}:flow));setSaved(true)
 }
 const remove=()=>{if(!current)return;const block=current;askDelete(block.title||block.type,async()=>{try{const nextBlocks=blocks.filter(b=>b.id!==block.id);const nextConnections=connections.filter(c=>c.from!==block.id&&c.to!==block.id);await persistFlowMutation(nextBlocks,nextConnections);setSelected(0);notify('Bloco excluído do fluxo e do Supabase.')}catch(error){notify(error instanceof Error?error.message:'Não foi possível excluir o bloco.')}})}
 const startBlockDrag=(e:import("react").PointerEvent<HTMLDivElement>,b:FlowBlock)=>{
  if((e.target as HTMLElement).closest('button,.connector-handle'))return
  e.preventDefault();e.stopPropagation()
  const rect=canvasRef.current?.getBoundingClientRect();if(!rect)return
  try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
  setSelected(b.id)
  if(dragAllEnabled){setDraggingAll({pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,origin:blocks.map(block=>({...block}))});setDragging(null);return}
  setDragging({id:b.id,dx:(e.clientX-rect.left+canvasRef.current!.scrollLeft)/(zoom/100)-b.x,dy:(e.clientY-rect.top+canvasRef.current!.scrollTop)/(zoom/100)-b.y})
 }
 const zoomAtPointer=(e:React.WheelEvent<HTMLDivElement>)=>{
  // macOS trackpad pinch is delivered as a wheel event with ctrlKey; ordinary two-finger scrolling pans naturally.
  if(!e.ctrlKey&&!e.metaKey)return
  e.preventDefault();const rect=e.currentTarget.getBoundingClientRect();const px=e.clientX-rect.left,py=e.clientY-rect.top
  const next=Math.max(25,Math.min(250,Math.round((zoom*Math.exp(-e.deltaY*0.0045))/5)*5));if(next===zoom)return
  const ratio=next/zoom;const left=(e.currentTarget.scrollLeft+px)*ratio-px;const top=(e.currentTarget.scrollTop+py)*ratio-py
  setZoom(next);requestAnimationFrame(()=>{if(canvasRef.current){canvasRef.current.scrollLeft=left;canvasRef.current.scrollTop=top}})
 }
 const startCanvasPan=(e:import("react").PointerEvent<HTMLDivElement>)=>{
  if((e.target as HTMLElement).closest('.map-block,.canvas-start,button,.connector-handle'))return
  if(e.button!==0&&e.button!==1)return
  e.preventDefault();panRef.current={pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY,scrollLeft:e.currentTarget.scrollLeft,scrollTop:e.currentTarget.scrollTop}
  try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
 }
 const moveCanvas=(e:import("react").PointerEvent<HTMLDivElement>)=>{
  if(panRef.current?.pointerId===e.pointerId){e.currentTarget.scrollLeft=panRef.current.scrollLeft-(e.clientX-panRef.current.clientX);e.currentTarget.scrollTop=panRef.current.scrollTop-(e.clientY-panRef.current.clientY);return}
  if(draggingAll?.pointerId===e.pointerId){const scale=zoom/100;const dx=(e.clientX-draggingAll.startX)/scale;const dy=(e.clientY-draggingAll.startY)/scale;setBlocks(draggingAll.origin.map(b=>({...b,x:Math.max(20,b.x+dx),y:Math.max(20,b.y+dy)})));markChanged();return}
  if(connecting!==null){const rect=canvasRef.current?.getBoundingClientRect();if(rect)setWirePointer({x:(e.clientX-rect.left+e.currentTarget.scrollLeft)/(zoom/100),y:(e.clientY-rect.top+e.currentTarget.scrollTop)/(zoom/100)});return}
  if(!dragging||!canvasRef.current)return
  const rect=canvasRef.current.getBoundingClientRect()
  const x=Math.max(20,(e.clientX-rect.left+e.currentTarget.scrollLeft)/(zoom/100)-dragging.dx)
  const y=Math.max(20,(e.clientY-rect.top+e.currentTarget.scrollTop)/(zoom/100)-dragging.dy)
  setBlocks(v=>v.map(b=>b.id===dragging.id?{...b,x,y}:b));markChanged()
 }
 const endCanvas=(e?:import("react").PointerEvent<HTMLDivElement>)=>{if(!e||panRef.current?.pointerId===e.pointerId)panRef.current=null;if(!e||draggingAll?.pointerId===e.pointerId)setDraggingAll(null);setDragging(null)}
 const drop=(e:React.DragEvent<HTMLDivElement>)=>{
  e.preventDefault();const rect=canvasRef.current?.getBoundingClientRect();if(!rect)return
  const x=Math.max(20,(e.clientX-rect.left+e.currentTarget.scrollLeft)/(zoom/100)-95);const y=Math.max(20,(e.clientY-rect.top+e.currentTarget.scrollTop)/(zoom/100)-35)
  if(dragType)addBlock(dragType,x,y);setDragType(null)
 }
 const connectTo=(to:number)=>{
  if(connectingOption){
   if(connectingOption.sourceId!==to){
    setBlocks(v=>v.map(block=>block.id===connectingOption.sourceId?{...block,options:optionsOf(block).map(option=>option.id===connectingOption.optionId?{...option,action:'block' as FlowAction,targetBlockId:to}:option)}:block))
    markChanged()
    notify('Opção conectada ao bloco selecionado.')
   }
   setConnectingOption(null)
  }else if(connecting!==null&&connecting!==to){
   setConnections(v=>[...v.filter(c=>c.from!==connecting),{from:connecting,to}])
   markChanged()
  }
  setConnecting(null);setWirePointer(null)
 }
 useEffect(()=>{let id='';try{id=localStorage.getItem('botmg-open-flow')||'';localStorage.removeItem('botmg-open-flow')}catch{}if(id&&id!==flowId&&flowList.some(f=>f.id===id))switchFlow(id)},[]);
 const switchFlow=(nextId:string)=>{
  if(nextId===flowId)return
  if(!saved&&!window.confirm('Existem alterações não salvas. Deseja descartar essas alterações e abrir outro fluxo?'))return
  const next=flowList.find(flow=>flow.id===nextId);if(!next)return
  setFlowId(next.id);setFlowTitle(next.name);const nextBlocks=Array.isArray(next.flow_data?.blocks)?next.flow_data.blocks:defaultBlocks;setBlocks(normalizeFlowBlocks(nextBlocks.some(b=>b.isStart)?nextBlocks:nextBlocks.map((b,i)=>({...b,isStart:i===0}))));setConnections(Array.isArray(next.flow_data?.connections)?next.flow_data.connections:[]);const nextTriggers=Array.isArray(next.flow_data?.triggers)?next.flow_data.triggers:[];setFlowTriggers(nextTriggers);setFlowTriggerDraft(nextTriggers.join('\n'));setSelected(1);setSaved(true)
 }
 const createFlow=()=>{
  if(!saved&&!window.confirm('Existem alterações não salvas. Deseja descartar essas alterações e criar outro fluxo?'))return
  const id=crypto.randomUUID();const name='Novo fluxo '+(flowList.length+1);const fresh=JSON.parse(JSON.stringify(defaultBlocks)) as FlowBlock[]
  setFlowList(v=>[...v,{id,name,status:'draft',flow_data:{blocks:fresh,connections:[{from:1,to:2}],triggers:[]}}]);setFlowId(id);setFlowTitle(name);setBlocks(fresh);setConnections([{from:1,to:2}]);setFlowTriggers([]);setFlowTriggerDraft('');setSelected(1);setSaved(false);notify('Novo fluxo criado. Dê um nome e salve.')
 }
 const deleteFlow=()=>{
  if(flowId==='botmg-main-flow'){notify('O fluxo principal não pode ser apagado.');return}
  if(!accessCode){notify('Conecte o acesso do BOTMG antes de excluir um fluxo.');return}
  const target=flowList.find(flow=>flow.id===flowId);if(!target)return
  askDelete(target.name,async()=>{
   try{const response=await fetch('/api/botmg/sync',{method:'POST',headers:{'Content-Type':'application/json','X-BOTMG-Access':accessCode},body:JSON.stringify({deleteFlowId:flowId})});const data=await response.json() as {error?:string;ok?:boolean};if(!response.ok||data.ok!==true)throw new Error(data.error||'Não foi possível confirmar a exclusão do fluxo no Supabase.')}catch(error){notify(error instanceof Error?error.message:'Falha ao apagar o fluxo.');return}
   const remaining=flowList.filter(flow=>flow.id!==flowId);setFlowList(remaining);const next=remaining.find(flow=>flow.status==='active')||remaining[0];if(next){setFlowId(next.id);setFlowTitle(next.name);setBlocks(next.flow_data.blocks||defaultBlocks);setConnections(next.flow_data.connections||[]);setSaved(true)}else{setBlocks(defaultBlocks);setConnections([{from:1,to:2}]);setFlowTitle('Atendimento automático BOTMG');setFlowId('botmg-main-flow');setSaved(false)}notify('Fluxo apagado do BOTMG e do Supabase.')
  })
 }
 const goToStart=()=>{
  const start=blocks.find(b=>b.isStart)||blocks[0];if(!start)return
  const el=canvasRef.current;if(!el)return
  el.scrollTo({left:Math.max(0,start.x*zoom/100-(el.clientWidth-190)/2),top:Math.max(0,start.y*zoom/100-(el.clientHeight-110)/2),behavior:'smooth'});setSelected(start.id)
 }
 useEffect(()=>{const frame=requestAnimationFrame(()=>goToStart());return()=>cancelAnimationFrame(frame)},[flowId])
 const fitMap=()=>{
  const el=canvasRef.current;if(!el||!blocks.length)return
  const minX=Math.min(...blocks.map(b=>b.x)),minY=Math.min(...blocks.map(b=>b.y))
  const maxX=Math.max(...blocks.map(b=>b.x+250)),maxY=Math.max(...blocks.map(b=>b.y+Math.max(170,120+optionsOf(b).length*24)))
  const width=Math.max(250,maxX-minX),height=Math.max(170,maxY-minY)
  const scale=Math.max(.25,Math.min(1.5,(el.clientWidth-100)/width,(el.clientHeight-100)/height))
  setZoom(Math.round(scale*100))
  requestAnimationFrame(()=>el.scrollTo({left:Math.max(0,minX*scale-(el.clientWidth-width*scale)/2),top:Math.max(0,minY*scale-(el.clientHeight-height*scale)/2),behavior:'smooth'}))
 }
 const saveFlow=async(publish=false)=>{
  if(savingFlow)return false
  if(!accessCode){
   notify('Não foi possível salvar no servidor: conecte o código de acesso do BOTMG e tente novamente.')
   return false
  }
  if(!flowTitle.trim()){
   notify('Informe um nome para o fluxo antes de salvar.')
   return false
  }
  setSavingFlow(true)
  try{
  const normalizedTriggers=Array.from(new Set(flowTriggerDraft.split(/\r?\n|,/).map(value=>value.trim()).filter(Boolean)))
  for(const block of blocks){
   if((['Imagem','Vídeo','Áudio','Arquivo'] as string[]).includes(block.type)){
    if(!block.mediaData&&!block.mediaUrl){notify('Configure um arquivo ou link HTTPS no bloco '+block.type+' antes de salvar.');return false}
    if(block.mediaUrl&&!/^https:\/\//i.test(block.mediaUrl)){notify('O link de mídia precisa começar com https://.');return false}
   }
   if(block.type==='Link'&&(!block.mediaUrl||!/^https:\/\//i.test(block.mediaUrl))){notify('Configure um endereço HTTPS válido no bloco Link antes de salvar.');return false}
   if(block.type==='Botões'&&(optionsOf(block).length<1||optionsOf(block).length>3)){notify('Botões rápidos precisam ter de 1 a 3 opções.');return false}
   if(block.type==='Menu / Lista'&&(optionsOf(block).length<1||optionsOf(block).length>10)){notify('Menu / Lista precisa ter de 1 a 10 opções.');return false}
   if(isChoice(block)&&optionsOf(block).some(option=>!option.label.trim())){notify('Preencha o texto de todas as opções antes de salvar.');return false}
   if(block.type==='Copiar texto'&&!String(block.copyCode||block.body||'').trim()){notify('Informe o texto ou código que será copiado no bloco Copiar texto.');return false}
   if(isChoice(block))for(const option of optionsOf(block)){
    if(option.action==='url'&&(!option.url||!/^https:\/\//i.test(option.url))){notify('Cada opção do tipo link precisa de um endereço HTTPS válido.');return false}
    if(option.action==='whatsapp'&&!/^[0-9]{8,15}$/.test(String(option.phone||'').replace(/\D/g,''))){notify('Confira o telefone com DDI e DDD de cada opção WhatsApp.');return false}
    if(option.action==='pix'&&!String(option.pixKey||'').trim()){notify('Informe a chave Pix de cada opção configurada como Pix.');return false}
    if(option.action==='block'&&option.targetBlockId!=null&&!blocks.some(target=>target.id===option.targetBlockId)){notify('O bloco de destino selecionado para uma opção não existe mais. Escolha outro destino ou deixe a opção sem destino.');return false}
   }
  }
  if(publish&&flowId!=='botmg-main-flow'&&normalizedTriggers.length===0){notify('Defina ao menos um gatilho antes de publicar este fluxo.');return false}
  const currentStatus=flowList.find(flow=>flow.id===flowId)?.status||'draft'
  const nextStatus=publish?'active':currentStatus
  const response=await fetch('/api/botmg/flow',{
   method:'POST',
   headers:{'Content-Type':'application/json','X-BOTMG-Access':accessCode},
   body:JSON.stringify({flow:{id:flowId,name:flowTitle.trim(),description:'',flow_data:{blocks,connections,triggers:normalizedTriggers},status:nextStatus}}),
   signal:AbortSignal.timeout(30000)
  })
  let data:{error?:string;ok?:boolean}
  try{data=await response.json() as {error?:string;ok?:boolean}}
  catch{throw new Error('O servidor respondeu em formato inválido. Suas alterações não foram confirmadas.')}
  if(!response.ok||data.ok!==true)throw new Error(data.error||'O servidor não confirmou o salvamento. Tente novamente.')
  localStorage.setItem('botmg-typebot-blocks',JSON.stringify(blocks))
  localStorage.setItem('botmg-typebot-connections',JSON.stringify(connections))
  localStorage.setItem('botmg-typebot-title',flowTitle.trim())
  const savedFlow={id:flowId,name:flowTitle.trim(),status:nextStatus,flow_data:{blocks,connections,triggers:normalizedTriggers}}
  setFlowList(v=>v.some(flow=>flow.id===flowId)?v.map(flow=>flow.id===flowId?savedFlow:flow):[...v,savedFlow])
  setFlowTitle(flowTitle.trim())
  setFlowTriggers(normalizedTriggers)
  setFlowTriggerDraft(normalizedTriggers.join('\n'))
  setSaved(true)
  notify(publish?'Fluxo publicado e confirmado no banco de dados.':'Alterações salvas e confirmadas no banco de dados.')
  return true
  }catch(error){
   notify(error instanceof Error?error.message:'Não foi possível salvar o fluxo. Tente novamente.')
   return false
  }finally{setSavingFlow(false)}
 }
 const startTest=()=>{const start=blocks.find(b=>b.isStart)||blocks.find(b=>b.id===1)||blocks[0];if(!start){notify('Adicione um bloco para iniciar o teste.');return}setTestBlockId(start.id);setTestEnded(false);setTestLog([]);setTesting(true)}
 const continueTest=()=>{
  if(!testBlock)return
  const next=connections.find(c=>c.from===testBlock.id)
  if(!next){setTestEnded(true);return}
  if(testBlock.type==='Espera'){window.setTimeout(()=>setTestBlockId(next.to),(testBlock.waitSeconds??5)*1000);return}
  setTestBlockId(next.to)
 }
 const followOption=(option:FlowOption)=>{
  const label=option.label
  setTestLog(v=>[...v,label])
  if(option.action==='block'){
   if(!option.targetBlockId){notify('Configure um bloco de destino para esta opção.');return}
   if(!blocks.some(b=>b.id===option.targetBlockId)){notify('O bloco de destino não existe mais.');return}
   setTestBlockId(option.targetBlockId);setTestEnded(false);return
  }
  if(option.action==='url'){
   if(!option.url){notify('Cadastre o endereço do link nesta opção.');return}
   window.open(option.url,'_blank','noopener,noreferrer');setTestEnded(true);return
  }
  if(option.action==='whatsapp'){
   const phone=(option.phone||'').replace(/\D/g,'')
   if(!phone){notify('Cadastre o número do WhatsApp com DDI e DDD.');return}
   window.open('https://wa.me/'+phone,'_blank','noopener,noreferrer');setTestEnded(true);return
  }
  if(option.action==='pix'){
   if(!option.pixKey){notify('Cadastre a chave Pix nesta opção.');return}
   navigator.clipboard?.writeText(option.pixKey).then(()=>notify('Chave Pix copiada.')).catch(()=>notify('Não foi possível copiar a chave Pix neste navegador.'))
   setTestEnded(true);return
  }
  setTestEnded(true)
 }
 const blockCenterY=(b:FlowBlock)=>b.y+Math.max(56,(112+(isChoice(b)?optionsOf(b).length*24:0))/2)
 const canvasSize={width:Math.max(5000,...blocks.map(b=>b.x+900)),height:Math.max(4000,...blocks.map(b=>b.y+700))}
 const testBlock=blocks.find(b=>b.id===testBlockId)
 return <section className={'page-content typebot-page '+(canvasExpanded?'canvas-expanded':'')}>
  <div className="section-head typebot-head"><div className="typebot-head-actions"><span className="saved-state">{saved?'✓ Salvo':'● Alterações não salvas'}</span><button className="btn outline" onClick={()=>askDelete('todos os blocos deste fluxo',async()=>{try{await persistFlowMutation([],[]);setSelected(0);notify('Blocos excluídos do fluxo e do Supabase.')}catch(error){notify(error instanceof Error?error.message:'Não foi possível limpar o fluxo.')}})}>Limpar mapa</button><button className="btn outline" onClick={startTest}><Play size={14}/> Testar fluxo</button><button type="button" className="btn outline" onClick={()=>{void saveFlow(false)}} disabled={savingFlow} aria-busy={savingFlow}>{savingFlow?<span className="button-spinner"/>:<Save size={14}/>} {savingFlow?'Salvando...':'Salvar fluxo'}</button><button type="button" className="btn primary" onClick={()=>{void saveFlow(true)}} disabled={savingFlow} aria-busy={savingFlow}>{savingFlow?<span className="button-spinner"/>:<Rocket size={14}/>} {savingFlow?'Publicando...':'Publicar fluxo'}</button><button className="btn outline" onClick={()=>{setFlowSettingsDraft(automationSettings);setFlowSettingsOpen(true)}}><Settings2 size={14}/> Configurações do fluxo</button></div></div>
  <div className="typebot-toolbar"><div className="flow-title-input"><Workflow size={16}/><input value={flowTitle} onChange={e=>{setFlowTitle(e.target.value);markChanged()}}/></div><div className="toolbar-right"><span className="canvas-hint">Pinça no trackpad para zoom · arraste para mover</span><button className="btn outline small" onClick={goToStart}><Home size={13}/> Início</button><button className={'btn small '+(dragAllEnabled?'primary':'outline')} onClick={()=>{setDragAllEnabled(v=>!v);setDraggingAll(null);setDragging(null)}} title={dragAllEnabled?'Desative para voltar a mover blocos individualmente':'Ative e arraste a mensagem inicial para mover todos os blocos juntos'}>{dragAllEnabled?<><Move size={13}/> Arrastar todos ativado</>:<><Move size={13}/> Arrastar todos</>}</button><button className="btn outline small" onClick={fitMap}><Maximize2 size={13}/> Ajustar mapa</button><button className="btn outline small" onClick={()=>setCanvasExpanded(v=>!v)}>{canvasExpanded?<><Minimize2 size={13}/> Recolher tela</>:<><Maximize2 size={13}/> Expandir tela</>}</button><button className="btn outline small add-new-trigger" onClick={()=>setShowPalette(v=>!v)}>＋ Adicionar novo</button>{showPalette&&renderBlockPicker()}<button className="zoom-btn" onClick={()=>setZoom(v=>Math.max(25,v-10))}>−</button><span className="zoom-label">{zoom}%</span><button className="zoom-btn" onClick={()=>setZoom(v=>Math.min(200,v+10))}>+</button></div></div>
  <div className={'typebot-workspace '+(!showPalette?'palette-hidden ':'')+(current?'inspector-open':'inspector-closed')}>
   <aside className="flow-manager"><div className="flow-manager-head"><b>Meus fluxos</b><button className="icon-btn" title="Criar fluxo" onClick={createFlow}><Plus size={15}/></button></div><div className="flow-manager-list">{flowList.map(flow=><button key={flow.id} className={'flow-manager-item '+(flow.id===flowId?'selected':'')} onClick={()=>switchFlow(flow.id)}><span className="flow-manager-name">{flow.name}</span><small>{flow.status==='active'?'Publicado':'Rascunho'}</small></button>)}</div><button className="flow-manager-delete" onClick={deleteFlow} disabled={flowId==='botmg-main-flow'}><Trash2 size={13}/> Apagar fluxo</button></aside>
   
   <div className="flow-canvas-wrap"><div className="canvas-topline"><span><span className="canvas-live-dot"/> MAPA DO FLUXO</span><span>{blocks.length} blocos · {connections.length+blocks.reduce((total,block)=>total+optionsOf(block).filter(option=>option.action==='block'&&option.targetBlockId!=null).length,0)} conexões</span></div><div className="flow-canvas" ref={canvasRef} title="No trackpad do Mac, aproxime ou afaste dois dedos para ampliar ou reduzir." onWheel={zoomAtPointer} onPointerDown={e=>{if(!(e.target as HTMLElement).closest('.block-picker-menu,.map-block-menu,.add-new-trigger'))setBlockPicker(null);startCanvasPan(e)}} onDragOver={e=>e.preventDefault()} onDrop={drop} onPointerMove={moveCanvas} onPointerUp={endCanvas} onPointerCancel={endCanvas}>
    <div className="flow-canvas-inner" style={{width:canvasSize.width*zoom/100,height:canvasSize.height*zoom/100}}><div className="flow-canvas-world" style={{width:canvasSize.width,height:canvasSize.height,transform:'scale('+zoom/100+')',transformOrigin:'top left'}}>
     <div className="canvas-start" onClick={goToStart}>▶ INÍCIO DO FLUXO</div>
     <svg className="flow-connections" width={canvasSize.width} height={canvasSize.height}>
      {connections.map((c,i)=>{const from=blocks.find(b=>b.id===c.from),to=blocks.find(b=>b.id===c.to);if(!from||!to)return null;const x1=from.x+(from.isStart?224:210),y1=blockCenterY(from),x2=to.x,y2=blockCenterY(to),mid=(x1+x2)/2;return <g key={'c'+i}><path d={'M '+x1+' '+y1+' C '+mid+' '+y1+', '+mid+' '+y2+', '+x2+' '+y2} fill="none" stroke="#8b73dc" strokeWidth="2.5"/><path d={'M '+(x2-7)+' '+(y2-5)+' L '+x2+' '+y2+' L '+(x2-7)+' '+(y2+5)} fill="none" stroke="#8b73dc" strokeWidth="2.5"/></g>})}
      {connecting!==null&&wirePointer&&(()=>{const source=blocks.find(b=>b.id===connecting);if(!source)return null;const x=source.x+(source.isStart?224:210),y=blockCenterY(source);return <path d={'M '+x+' '+y+' L '+wirePointer.x+' '+wirePointer.y} fill="none" stroke="#f3c969" strokeWidth="3" strokeDasharray="7 5"/>})()}{blocks.flatMap(b=>optionsOf(b).filter(o=>o.action==='block'&&o.targetBlockId).map(o=>{const to=blocks.find(x=>x.id===o.targetBlockId);if(!to)return null;const x1=b.x+(b.isStart?224:210),y1=blockCenterY(b),x2=to.x,y2=blockCenterY(to),mid=(x1+x2)/2;return <g key={b.id+'-'+o.id}><path d={'M '+x1+' '+y1+' C '+mid+' '+y1+', '+mid+' '+y2+', '+x2+' '+y2} fill="none" stroke="#8b73dc" strokeWidth="2.5"/></g>}))}
     </svg>
     {connections.map((c,i)=>{const from=blocks.find(b=>b.id===c.from),to=blocks.find(b=>b.id===c.to);if(!from||!to)return null;const x=(from.x+(from.isStart?224:210)+to.x)/2,y=(blockCenterY(from)+blockCenterY(to))/2;return <div key={'wire-controls-'+i} className="wire-controls"><button key={'insert-'+i} type="button" className="connection-insert-button" title="Inserir bloco nesta conexão" aria-label="Inserir bloco nesta conexão" style={{left:x,top:y}} onPointerDown={e=>{e.preventDefault();e.stopPropagation();setConnectionInsert({from:c.from,to:c.to});setBlockPicker(null)}} onClick={e=>{e.preventDefault();e.stopPropagation();setConnectionInsert({from:c.from,to:c.to});setBlockPicker(null)}}><Plus size={15} strokeWidth={2.8}/></button><button type="button" className="connection-remove-button" title="Desconectar estes blocos" aria-label="Desconectar estes blocos" style={{left:x,top:y+23}} onPointerDown={e=>{e.preventDefault();e.stopPropagation()}} onClick={e=>{e.preventDefault();e.stopPropagation();setConnections(v=>v.filter((_,idx)=>idx!==i));setConnectionInsert(null);markChanged();notify('Ligação removida. Arraste a bolinha de saída para outro bloco.')}}>×</button></div>})}
     {connectionInsert&&(()=>{const from=blocks.find(b=>b.id===connectionInsert.from),to=blocks.find(b=>b.id===connectionInsert.to);if(!from||!to)return null;const x=(from.x+(from.isStart?224:210)+to.x)/2,y=(blockCenterY(from)+blockCenterY(to))/2;return <div className="connection-insert-picker" style={{left:Math.max(8,Math.min(canvasSize.width-286,x-135)),top:Math.max(8,Math.min(canvasSize.height-350,y+20))}}><div className="block-picker-title">Inserir bloco na conexão</div><div className="block-picker-grid">{blockTypes.map(type=><button key={type} onPointerDown={e=>e.stopPropagation()} onClick={()=>insertBlockOnConnection(connectionInsert.from,connectionInsert.to,type)}><span>{blockIcons[type]}</span>{type==='Modelo de mensagem'?'Template':type==='Botões'?'Botões rápidos':type}</button>)}</div><button className="connection-insert-cancel" onClick={()=>setConnectionInsert(null)}>Cancelar</button></div>})()}{blocks.map((b,i)=><div key={b.id} className={'map-block '+(b.isStart?'map-block-start ':'')+(selected===b.id?'chosen ':'')+(dragging?.id===b.id?'is-dragging ':'')+(blockPicker?.sourceId===b.id?'popup-open':'')} style={{left:b.x,top:b.y}} onPointerDown={e=>startBlockDrag(e,b)} onClick={()=>setSelected(b.id)}>
      <div className="connector-handle input-handle" title="Solte aqui a ligação que vem de outro bloco" onPointerUp={e=>{e.stopPropagation();connectTo(b.id)}}/>
      <div className="map-block-top"><span className="map-block-icon">{blockIcons[b.type]}</span><span className="map-block-index">B{i+1}</span><span className="map-block-type">{b.type==='Botões'?'Botões rápidos':b.type}</span>{b.isStart&&<span className="map-start-badge">INÍCIO</span>}<button className="map-block-menu" title="Adicionar bloco" onClick={e=>{e.stopPropagation();setSelected(b.id);setBlockPicker(blockPicker?.sourceId===b.id&&blockPicker.optionIndex===undefined?null:{sourceId:b.id})}}>＋</button></div>{b.type==='Espera'?<b>Aguardar {b.waitSeconds??5} segundos</b>:b.type==='Copiar texto'?<><b>{b.title||'Copiar texto'}</b><p>{b.copyDescription||'Botão nativo para copiar'}</p></>:<><b>{b.title}</b><p>{b.body}{b.mediaName?' · '+b.mediaName:''}{b.mediaUrl?' · '+b.mediaUrl:''}</p></>}
      {blockPicker?.sourceId===b.id&&blockPicker.optionIndex===undefined&&renderBlockPicker(b.id)}
      {isChoice(b)&&<div className="map-options">{optionsOf(b).slice(0,b.type==='Botões'?3:10).map((o,oi)=><div className="map-option-row" key={o.id}><span>{o.label} → {o.action==='block'?(blocks.find(x=>x.id===Number(o.targetBlockId))?.title||'Definir destino'):o.action==='url'?'Link':o.action==='whatsapp'?'WhatsApp':o.action==='pix'?'Pix':'Encerrar'}</span><button title={'Conectar '+o.label+' a um bloco existente'} aria-label={'Conectar '+o.label+' a um bloco existente'} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();setSelected(b.id);setConnecting(b.id);setConnectingOption({sourceId:b.id,optionId:o.id});setWirePointer(null);setBlockPicker(null);notify('Agora clique na bolinha de entrada do bloco de destino.')}}>↗</button><button title={'Adicionar etapa após '+o.label} onClick={e=>{e.stopPropagation();setBlockPicker(blockPicker?.sourceId===b.id&&blockPicker.optionIndex===oi?null:{sourceId:b.id,optionIndex:oi})}}>＋</button>{blockPicker?.sourceId===b.id&&blockPicker.optionIndex===oi&&renderBlockPicker(b.id,oi)}</div>)}</div>}
      <div className="connector-handle output-handle" title="Arraste esta bolinha até outro bloco para mover a conexão. Use o + no meio da linha para inserir uma etapa sem perder o destino atual." onPointerDown={e=>{e.stopPropagation();e.preventDefault();setConnectingOption(null);if(connections.some(c=>c.from===b.id)){setConnections(v=>v.filter(c=>c.from!==b.id));markChanged()}setConnecting(b.id);setWirePointer(null);setSelected(b.id)}} onPointerUp={e=>{e.stopPropagation();if(connecting!==null)connectTo(b.id)}}/><div className="block-connectors"><span/></div>
     </div>)}
     {blocks.length===0&&<div className="canvas-empty"><div>＋</div><b>Seu mapa está vazio</b><p>Arraste uma função da biblioteca para começar.</p></div>}
    </div></div>
    <div className="canvas-instructions">{connectingOption?'Conectando opção: clique na bolinha de entrada do bloco desejado.':connecting!==null?'Arraste da bolinha de saída até a bolinha de entrada do bloco de destino.':dragAllEnabled?'Modo Arrastar todos ativo: arraste a mensagem inicial ou qualquer bloco para mover o fluxo inteiro.':'Arraste os blocos livremente. Configure o que cada opção deve executar.'}</div>
   </div></div>
   {current&&<aside className="block-inspector"><div className="inspector-heading"><div><b>Editar bloco</b><small>{current?'Configure o conteúdo e o destino de cada opção.':'Selecione um bloco no mapa.'}</small></div>{current&&<button className="icon-btn" onClick={()=>setSelected(0)}><X size={16}/></button>}</div>
    {current?<><button className={'btn full '+(current.isStart?'primary':'outline')} onClick={()=>setAsStart(current.id)}>{current.isStart?<><CheckCircle2 size={14}/> Este bloco é o início</>:<><Home size={14}/> Definir como início</>}</button><div className="inspector-add-block"><button className="btn outline full" onClick={e=>{e.stopPropagation();setBlockPicker(blockPicker?.sourceId===current.id&&blockPicker.optionIndex===undefined?null:{sourceId:current.id})}}><Plus size={14}/> Adicionar novo bloco neste fluxo</button>{blockPicker?.sourceId===current.id&&blockPicker.optionIndex===undefined&&renderBlockPicker(current.id)}</div><div className="inspector-block-title"><span className="palette-symbol">{blockIcons[current.type]}</span><div><small>B{blocks.findIndex(b=>b.id===current.id)+1}</small><b>{current.type==='Botões'?'Botões rápidos':current.type}</b></div><button className="delete-block" onClick={remove}><Trash2 size={15}/></button></div>
     {current.type!=='Espera'&&current.type!=='Copiar texto'&&<><label className="field-label">Nome do bloco<input value={current.title} onChange={e=>update({title:e.target.value})}/></label>
     <label className="field-label">Descrição / mensagem<textarea rows={4} value={current.body} onChange={e=>update({body:e.target.value})} placeholder="Digite a descrição que será enviada acima das opções..."/></label>
     {((['Imagem','Vídeo','Áudio','Arquivo'] as string[]).includes(current.type))&&<div className="flow-media-editor">
      <label className="field-label">Arquivo para enviar<input type="file" accept={current.type==='Imagem'?'image/*':current.type==='Vídeo'?'video/*':current.type==='Áudio'?'audio/*':undefined} onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>3*1024*1024){notify('O arquivo selecionado ultrapassa 3 MB. Use um link HTTPS para arquivos maiores.');e.currentTarget.value='';return}const reader=new FileReader();reader.onload=()=>{const data=String(reader.result||'');if(!data.startsWith('data:')){notify('Não foi possível ler o arquivo.');return}update({mediaData:data,mediaName:file.name,mediaMimeType:file.type,mediaUrl:''});notify('Arquivo carregado no bloco. Salve o fluxo para confirmar.')};reader.onerror=()=>notify('Falha ao ler o arquivo selecionado.');reader.readAsDataURL(file)}}/><small>Upload direto até 3 MB. Para arquivos maiores, use um link HTTPS público e direto para o arquivo (não uma página de visualização).</small></label>
      <label className="field-label">Ou link HTTPS do arquivo<input type="url" value={current.mediaUrl||''} onChange={e=>update({mediaUrl:e.target.value,mediaData:'',mediaName:'',mediaMimeType:''})} placeholder="https://..."/></label>
      {(current.mediaName||current.mediaUrl)&&<div className="flow-media-selected"><span>{current.mediaName||current.mediaUrl}</span><button type="button" onClick={()=>update({mediaData:'',mediaUrl:'',mediaName:'',mediaMimeType:''})}>Remover arquivo</button></div>}
     </div>}
     {current.type==='Link'&&<label className="field-label">Endereço do link (HTTPS)<input type="url" value={current.mediaUrl||''} onChange={e=>update({mediaUrl:e.target.value})} placeholder="https://exemplo.com"/></label>}
     {current.type==='Mensagem pronta'&&<div className="inspector-options"><div className="options-title">Mensagens prontas</div>{templates.filter(t=>t.category===READY_CATEGORY).length===0?<p className="muted">Ainda não há mensagens prontas. Crie uma na seção Mensagens prontas.</p>:<><PanelSelect value={current.templateId||''} onChange={applyReady} options={[{value:'',label:'Selecione uma mensagem...'},...templates.filter(t=>t.category===READY_CATEGORY).map(t=>({value:t.id,label:t.name}))]}/><small>Texto: {templates.find(t=>t.id===current.templateId)?.caption||'—'}</small></>}</div>}
     {current.type==='Modelo de mensagem'&&<div className="inspector-options"><div className="options-title">Biblioteca de modelos</div>{templates.length===0?<p className="muted">Ainda não há modelos salvos. Crie um na seção Modelos.</p>:<><PanelSelect value={current.templateId||''} onChange={applyTemplate} options={[{value:'',label:'Selecione um modelo...'},...templates.map(t=>({value:t.id,label:t.name}))]}/>{current.templateId&&templates.find(t=>t.id===current.templateId)?.image&&<img className="inspector-template-image" src={templates.find(t=>t.id===current.templateId)?.image} alt="Prévia do modelo"/>}<small>Legenda: {templates.find(t=>t.id===current.templateId)?.caption||'—'}</small></>}</div>}
     {current.type==='Menu / Lista'&&<><label className="field-label">Texto do botão de opções<input value={current.listButton||''} placeholder="Ex.: Clique aqui" onChange={e=>update({listButton:e.target.value})}/></label><label className="field-label">Cabeçalho das opções (opcional)<input value={current.listHeader||''} placeholder="Deixe vazio para não exibir" onChange={e=>update({listHeader:e.target.value})}/></label></>}
     {isChoice(current)&&<><label className="field-label choice-format-field">Formato no WhatsApp<PanelSelect value={current.type} onChange={v=>{const nextType=v as BlockType;if(nextType==='Botões'&&optionsOf(current).length>3){notify('Botões rápidos aceitam até 3 opções. Remova opções ou mantenha Menu / Lista.');return}update({type:nextType})}} options={[{value:'Botões',label:'Botões rápidos (até 3 opções)'},{value:'Menu / Lista',label:'Menu / Lista (várias opções)'}]}/><small>Botões rápidos aparecem direto na conversa, sem abrir uma lista. Use-os para respostas como Sim / Não.</small></label><div className="inspector-options"><div className="options-title">Opções e destinos <button onClick={()=>{const opts=[...optionsOf(current),{id:'opt-'+Date.now(),label:'Nova opção',action:'block' as FlowAction}];const nextType=current.type==='Botões'&&opts.length>3?'Menu / Lista':current.type;update({type:nextType,options:opts});if(nextType!==current.type)notify('O bloco passou para Menu / Lista porque ultrapassou 3 opções.')}}><Plus size={13}/> Adicionar</button></div>
      {optionsOf(current).map((option,i)=><div className="option-config" key={option.id}>
       <div className="option-line"><input aria-label="Texto do botão" maxLength={current.type==='Botões'?20:100} value={option.label} onChange={e=>updateOption(i,{label:e.target.value})}/><button aria-label="Remover opção" onClick={()=>askDelete(option.label,async()=>{try{const opts=optionsOf(current).filter((_,j)=>j!==i);const nextBlocks=blocks.map(b=>b.id===current.id?{...b,options:opts}:b);await persistFlowMutation(nextBlocks,connections);notify('Opção excluída do fluxo e do Supabase.')}catch(error){notify(error instanceof Error?error.message:'Não foi possível excluir a opção.')}})}><Trash2 size={13}/></button></div>
       <label className="field-label">Ao clicar, executar<PanelSelect value={option.action} onChange={v=>updateOption(i,{action:v as FlowAction})} options={[{value:'block',label:'Ir para outro bloco'},{value:'url',label:'Abrir endereço / link'},{value:'whatsapp',label:'Abrir conversa no WhatsApp'},{value:'pix',label:'Copiar chave Pix'},{value:'end',label:'Encerrar atendimento'}]}/></label>
       {option.action==='block'&&<div className="field-label option-destination-field"><label>Bloco de destino<PanelSelect value={option.targetBlockId==null?'':String(option.targetBlockId)} onChange={v=>updateOption(i,{targetBlockId:v?Number(v):undefined})} options={[{value:'',label:'Selecione o próximo bloco...'},...blocks.filter(b=>b.id!==current.id).map(b=>({value:String(b.id),label:`${b.title||b.type} · ${b.type}`}))]}/></label>{option.targetBlockId!=null&&<button type="button" className="option-disconnect-btn" onClick={()=>updateOption(i,{targetBlockId:undefined})}>Desconectar</button>}</div>}
       {option.action==='url'&&<label className="field-label">Endereço de destino<input type="url" placeholder="https://exemplo.com/planos" value={option.url||''} onChange={e=>updateOption(i,{url:e.target.value})}/></label>}
       {option.action==='whatsapp'&&<label className="field-label">WhatsApp (DDI + DDD + número)<input inputMode="tel" placeholder="5511999999999" value={option.phone||''} onChange={e=>updateOption(i,{phone:e.target.value})}/></label>}
       {option.action==='pix'&&<label className="field-label">Chave Pix<input placeholder="CPF, e-mail, telefone ou chave aleatória" value={option.pixKey||''} onChange={e=>updateOption(i,{pixKey:e.target.value})}/></label>}
      </div>)}
      
     </div></>}
     </>}{current.type==='Copiar texto'&&<><label className="field-label">Título<input value={current.title} onChange={e=>update({title:e.target.value})} placeholder="Ex.: Dados para pagamento"/></label><label className="field-label">Descrição opcional<textarea rows={3} value={current.copyDescription||''} onChange={e=>update({copyDescription:e.target.value})} placeholder="Ex.: Toque no botão abaixo para copiar a chave."/></label><label className="field-label">Texto, código ou chave que será copiada<input value={current.copyCode??current.body??''} onChange={e=>update({copyCode:e.target.value})} placeholder="Digite o código ou a chave"/></label><label className="field-label">Texto do botão<input value={current.copyButtonText||'Copiar'} onChange={e=>update({copyButtonText:e.target.value})} placeholder="Ex.: Copiar chave Pix"/></label><small className="muted">O BOTMG tenta enviar um botão nativo “Copiar” para o texto/código. Se a sessão WAHA não aceitar esse botão, envia o conteúdo como texto selecionável para não perder a informação.</small></>}{current.type==='Espera'&&<label className="field-label">Tempo de espera (segundos)<input type="number" min="1" max="10" value={current.waitSeconds??5} onChange={e=>update({waitSeconds:Math.max(1,Math.min(10,Number(e.target.value)||1))})}/></label>}{current.type!=='Espera'&&current.type!=='Copiar texto'&&<><div className="inspector-meta"><span>Posição no mapa</span><b>X: {Math.round(current.x)} · Y: {Math.round(current.y)}</b></div></>}
    </>:<div className="inspector-empty"><Blocks size={27}/><p>Escolha um bloco no mapa para editar o conteúdo, os botões e os destinos.</p></div>}
   </aside>}
  </div>
  {pendingDelete&&<div className="modal-backdrop" onClick={()=>setPendingDelete(null)}><div className="modal delete-confirm-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h3>Confirmar exclusão</h3><p>Tem certeza de que deseja apagar <b>{pendingDelete.name}</b>?</p></div><button className="icon-btn" aria-label="Fechar" onClick={()=>setPendingDelete(null)}><X size={18}/></button></div><div className="modal-actions"><button className="btn outline" onClick={()=>setPendingDelete(null)}>Cancelar</button><button className="btn primary" onClick={()=>{const action=pendingDelete.action;setPendingDelete(null);void action()}}>Confirmar exclusão</button></div></div></div>}
  {flowSettingsOpen&&<div className="modal-backdrop" onClick={()=>setFlowSettingsOpen(false)}><div className="modal command-modal flow-settings-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h3>Configurações do fluxo</h3><p>Defina quando e para quem o BOTMG deve responder.</p></div><button className="icon-btn" onClick={()=>setFlowSettingsOpen(false)}><X size={18}/></button></div>
   <label className="field-label">Tempo para a primeira resposta<PanelSelect value={String(flowSettingsDraft.response_delay_seconds)} onChange={v=>setFlowSettingsDraft(d=>({...d,response_delay_seconds:Number(v)}))} options={[{value:'0',label:'Imediato'},...Array.from({length:10},(_,i)=>({value:String(i+1),label:`${i+1} ${i===0?'segundo':'segundos'}`}))]}/></label>
   <div className="flow-settings-group"><h4>Gatilhos para iniciar este fluxo</h4><p className="muted">Digite uma palavra ou frase por linha. Gatilhos específicos têm prioridade sobre o curinga *.</p><label className="field-label">Palavras e frases<textarea rows={4} value={flowTriggerDraft} onChange={e=>setFlowTriggerDraft(e.target.value)} placeholder={"*\nOi\nBom dia\nQuero consultar planos"}/></label><small className="muted">Use * para iniciar este fluxo com qualquer mensagem, como alternativa quando nenhum gatilho específico corresponder.</small></div>
   <div className="flow-settings-group"><h4>Onde responder</h4><div className="setting-row"><div><b>Conversas privadas</b><p>Responder mensagens individuais.</p></div><button className={'switch '+(flowSettingsDraft.allow_private?'on':'')} onClick={()=>setFlowSettingsDraft(v=>({...v,allow_private:!v.allow_private}))}><i/></button></div><div className="setting-row"><div><b>Grupos do WhatsApp</b><p>Permitir respostas automáticas em grupos.</p></div><button className={'switch '+(flowSettingsDraft.allow_groups?'on':'')} onClick={()=>setFlowSettingsDraft(v=>({...v,allow_groups:!v.allow_groups}))}><i/></button></div></div>
   <div className="flow-settings-group"><h4>Quais contatos podem receber respostas</h4><div className="setting-row"><div><b>Contatos salvos</b><p>Números presentes na agenda do WhatsApp.</p></div><button className={'switch '+(flowSettingsDraft.reply_saved?'on':'')} onClick={()=>setFlowSettingsDraft(v=>({...v,reply_saved:!v.reply_saved}))}><i/></button></div><div className="setting-row"><div><b>Contatos não salvos</b><p>Números que não estão salvos na agenda.</p></div><button className={'switch '+(flowSettingsDraft.reply_unsaved?'on':'')} onClick={()=>setFlowSettingsDraft(v=>({...v,reply_unsaved:!v.reply_unsaved}))}><i/></button></div><small className="muted">A identificação é consultada na agenda vinculada ao WhatsApp. Se o status não puder ser confirmado, o BOTMG não responderá quando um dos grupos estiver desativado.</small></div>
   <div className="modal-actions"><button className="btn outline" onClick={()=>setFlowSettingsOpen(false)}>Cancelar</button><button className="btn primary" disabled={savingFlowSettings} onClick={async()=>{if(savingFlowSettings)return;setSavingFlowSettings(true);try{if(!accessCode)throw new Error('Conecte o acesso do BOTMG antes de salvar os gatilhos.');onAutomationSettingsChange(flowSettingsDraft);const ok=await saveFlow(false);if(ok)setFlowSettingsOpen(false)}catch(error){notify(error instanceof Error?error.message:'Não foi possível salvar as configurações.')}finally{setSavingFlowSettings(false)}}}>{savingFlowSettings?<><span className="button-spinner"/>Salvando...</>:<><CheckCircle2 size={15}/> Salvar configurações</>}</button></div>
  </div></div>}
  {testing&&<div className="modal-backdrop" onClick={()=>setTesting(false)}><div className="modal flow-test-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h3>Testar fluxo · {flowTitle}</h3><p>Simulação local das ações configuradas nos botões.</p></div><button className="icon-btn" onClick={()=>setTesting(false)}><X size={18}/></button></div>
   <div className="flow-test-chat"><div className="flow-test-label">BOTMG · PRÉVIA</div>{testLog.map((v,i)=><div className="flow-test-user" key={i}>{v}</div>)}{testBlock&&!testEnded?<div className="flow-test-message"><b>{testBlock.title}</b><p>{testBlock.body}</p>{isChoice(testBlock)?optionsOf(testBlock).map(o=><button key={o.id} onClick={()=>followOption(o)}>{o.label}</button>):<button onClick={continueTest}>{testBlock.type==='Espera'?'Aguardar '+(testBlock.waitSeconds??5)+' segundos e continuar':'Continuar'}</button>}</div>:<div className="flow-test-ended">{testEnded?'Fim desta etapa.':'Fluxo concluído.'}</div>}</div>
   <div className="modal-actions"><button className="btn outline" onClick={startTest}>Reiniciar teste</button><button className="btn primary" onClick={()=>setTesting(false)}>Fechar teste</button></div>
  </div></div>}
 </section>
}
type DashboardStats = {conversations:number;contacts:number;incoming_total:number;incoming_today:number;automatic_total:number;daily:{day:string;incoming:number;automatic:number}[];recent:{chat_id:string|null;direction:string;body:string;created_at:string;is_automatic:boolean}[]}
function Dashboard({setActive,commands,serverFlows,connected,accessCode}:{setActive:(s:Section)=>void;commands:BotCommand[];serverFlows:{id:string;status:string}[];connected:boolean;accessCode:string}) {
 const [stats,setStats]=useState<DashboardStats|null>(null)
 const [statsError,setStatsError]=useState('')
 useEffect(()=>{
  let alive=true
  const load=()=>{
   if(!accessCode)return
   fetch('/api/botmg/stats',{cache:'no-store',headers:{'X-BOTMG-Access':accessCode}})
    .then(async response=>{const data=await response.json() as DashboardStats&{error?:string};if(!response.ok)throw new Error(data.error||'Não foi possível carregar os indicadores.');if(alive){setStats(data);setStatsError('')}})
    .catch(error=>{if(alive)setStatsError(error instanceof Error?error.message:'Não foi possível carregar os indicadores.')})
  }
  load()
  const timer=window.setInterval(load,30000)
  return()=>{alive=false;window.clearInterval(timer)}
 },[accessCode])

 const activeCommands=commands.filter(command=>command.status).length
 const publishedFlows=serverFlows.filter(flow=>flow.status==='active').length
 const automations=activeCommands+publishedFlows
 const responseRate=stats&&stats.incoming_total>0?Math.min(100,Math.round(stats.automatic_total*100/stats.incoming_total))+'%':'—'
 const daily=stats?.daily??[]
 const maxDaily=Math.max(1,...daily.map(day=>Math.max(day.incoming,day.automatic)))
 const dayLabel=(day:string)=>new Date(day+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','')
 const hasActivity=(stats?.recent.length??0)>0

 return <section className="page-content dashboard">
  <div className="metrics-grid">
   <Metric icon={MessageCircle} label="Conversas recebidas" value={stats?String(stats.conversations):'—'} note={stats?`${stats.incoming_today} mensagens hoje`:(statsError||'Carregando...')} tone="neutral"/>
   <Metric icon={Workflow} label="Automações ativas" value={String(automations)} note={`${activeCommands} comandos · ${publishedFlows} fluxos publicados`} tone="neutral"/>
   <Metric icon={Users} label="Contatos" value={stats?String(stats.contacts):'—'} note={stats?'Contatos já atendidos':'Carregando...'} tone="neutral"/>
   <Metric icon={Activity} label="Taxa de resposta" value={responseRate} note="Respostas automáticas sobre mensagens recebidas" tone="neutral"/>
  </div>
  <div className="dashboard-columns">
   <div className="panel activity-panel">
    <div className="panel-heading"><div><h3>Atividade da operação</h3><p>{connected?'Mensagens dos últimos 7 dias.':'WhatsApp desconectado: as respostas automáticas estão paradas.'}</p></div></div>
    {stats&&hasActivity?<>
     <div className="dash-bars">
      {daily.map(day=><div className="dash-bar-col" key={day.day} title={`${day.incoming} recebidas · ${day.automatic} automáticas`}>
       <div className="dash-bar-pair">
        <i className="dash-bar in" style={{height:`${Math.round(day.incoming*100/maxDaily)}%`}}/>
        <i className="dash-bar out" style={{height:`${Math.round(day.automatic*100/maxDaily)}%`}}/>
       </div>
       <span>{dayLabel(day.day)}</span>
      </div>)}
     </div>
     <div className="dash-legend"><span><i className="dash-bar in"/> Recebidas</span><span><i className="dash-bar out"/> Respondidas automaticamente</span></div>
     <div className="dash-recent">
      <b>Últimas mensagens</b>
      {stats.recent.map((item,index)=><div className="dash-recent-item" key={index}>
       <span className={item.direction==='incoming'?'dash-tag in':'dash-tag out'}>{item.direction==='incoming'?'Recebida':(item.is_automatic?'Automática':'Enviada')}</span>
       <div><small>{item.chat_id||'Sem contato'} · {new Date(item.created_at).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small><p>{item.body||'(mídia ou sem texto)'}</p></div>
      </div>)}
     </div>
    </>:<div className="chart-empty"><div className="chart-empty-copy"><BarChart3 size={17}/> {statsError||(stats?'Ainda não há atividade registrada.':'Carregando atividade...')}</div></div>}
   </div>
   <div className="panel quick-panel"><div className="panel-heading"><div><h3>Acesso rápido</h3><p>Atalhos para as principais funções.</p></div></div><div className="quick-list"><Quick icon={Workflow} title="Fluxos" desc="Ver e editar os fluxos." action={()=>setActive('Fluxos')}/><Quick icon={MessageCircle} title="WhatsApp" desc="Verificar a conexão do canal." action={()=>setActive('WhatsApp')}/><Quick icon={Command} title="Comandos" desc="Gerenciar respostas automáticas." action={()=>setActive('Comandos')}/></div></div>
  </div>
 </section>
}
function Metric({icon:Icon,label,value,note,tone}:{icon:typeof Activity;label:string;value:string;note:string;tone:string}){return <div className="metric-card"><div className={'metric-icon '+tone}><Icon size={18}/></div><span>{label}</span><strong>{value}</strong><small>{note}</small></div>}
function Quick({icon:Icon,title,desc,action}:{icon:typeof Activity;title:string;desc:string;action:()=>void}){return <button className="quick-item" onClick={action}><div className="quick-icon"><Icon size={17}/></div><div><b>{title}</b><small>{desc}</small></div><ChevronRight size={17}/></button>}
export default App
