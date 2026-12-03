// Anexos de arquivo único da obra — Cartão CNPJ (comprovante da Receita) e
// Contrato social: quem vê a obra abre o arquivo; o Administrador (`manage`)
// anexa, troca e remove. Um arquivo de cada por obra.
import { useRef, useState } from 'react'
import { FileCheck2, FileText, Paperclip, Trash2, ExternalLink, RefreshCw, TriangleAlert, Landmark, ScrollText } from 'lucide-react'
import { abrirAnexo, anexarAnexo, mensagemErro, removerAnexo, type Obra, type TipoAnexo } from '../../services/obras'
import { Botao, ConfirmDialog, SectionTitle } from './ui'

const ACEITOS = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'
const RECEITA = 'https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/Cnpjreva_Solicitacao.asp'

/** Textos e limites de cada anexo (o limite é conferido de novo no NEXUS). */
const CONFIG: Record<TipoAnexo, {
  titulo: string; Icon: React.ElementType; maxMb: number; nomeCurto: string; remover: string
  vazio: string; botao: string; desatualizado: string; receita: boolean
}> = {
  cartao_cnpj: {
    titulo: 'Cartão CNPJ', Icon: FileCheck2, maxMb: 10, nomeCurto: 'Cartão CNPJ', remover: 'Remover cartão CNPJ?',
    vazio: 'Nenhum cartão anexado.', botao: 'Anexar cartão CNPJ', receita: true,
    desatualizado: 'O CNPJ da obra mudou depois deste anexo. Emita um cartão novo na Receita e anexe de novo.',
  },
  contrato_social: {
    titulo: 'Contrato social', Icon: ScrollText, maxMb: 25, nomeCurto: 'Contrato social', remover: 'Remover contrato social?',
    vazio: 'Nenhum contrato social anexado.', botao: 'Anexar contrato social', receita: false,
    desatualizado: 'O CNPJ da obra mudou depois deste anexo. Confira se este contrato social ainda é o da empresa e, se não for, anexe o certo.',
  },
}

/** Página da Receita com o CNPJ da obra já preenchido (só falta o desafio de segurança). Null se não há 14 dígitos. */
function linkReceita(cnpj: string): string | null {
  const digitos = cnpj.replace(/\D/g, '')
  return digitos.length === 14 ? `${RECEITA}?cnpj=${digitos}` : null
}

function dataHora(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

function tamanhoLegivel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function AnexoSecao({ tipo, obra, canManage, onAtualizada, avisar }: {
  tipo: TipoAnexo
  obra: Obra
  canManage: boolean
  onAtualizada: (obra: Obra) => void
  avisar: (texto: string, erro?: boolean) => void
}) {
  const entrada = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState(false)
  const [abrindo, setAbrindo] = useState(false)
  const [removendo, setRemovendo] = useState(false)
  const cfg = CONFIG[tipo]
  const anexo = obra[tipo] ?? null
  const receita = cfg.receita ? linkReceita(obra.cnpj) : null

  // Quem só consulta não tem o que fazer numa obra sem o anexo.
  if (!anexo && !canManage) return null

  async function enviar(arquivo: File) {
    if (arquivo.size > cfg.maxMb * 1024 * 1024) { avisar(`O arquivo passa de ${cfg.maxMb} MB.`, true); return }
    setEnviando(true)
    const r = await anexarAnexo(obra.id, tipo, arquivo)
    setEnviando(false)
    if (!r.ok) { avisar(mensagemErro(r.erros), true); return }
    onAtualizada(r.data)
    avisar(`${cfg.nomeCurto} ${anexo ? 'substituído' : 'anexado'}`)
  }

  async function abrir() {
    // Abre a aba já no clique (antes do fetch) pro navegador não barrar como pop-up.
    const aba = window.open('', '_blank')
    if (aba) aba.opener = null
    setAbrindo(true)
    const r = await abrirAnexo(obra.id, tipo)
    setAbrindo(false)
    if (!r.ok) { aba?.close(); avisar(mensagemErro(r.erros), true); return }
    if (aba) aba.location.href = r.data.url
    else window.location.assign(r.data.url)
  }

  async function remover() {
    const r = await removerAnexo(obra.id, tipo)
    if (!r.ok) { avisar(mensagemErro(r.erros), true); return }
    onAtualizada({ ...obra, [tipo]: null })
    avisar(`${cfg.nomeCurto} removido`)
  }

  return (
    <>
      <SectionTitle Icon={cfg.Icon}>{cfg.titulo}</SectionTitle>
      <input
        ref={entrada}
        type="file"
        accept={ACEITOS}
        className="hidden"
        onChange={e => {
          const arquivo = e.target.files?.[0]
          e.target.value = '' // deixa escolher o mesmo arquivo de novo
          if (arquivo) void enviar(arquivo)
        }}
      />

      {anexo ? (
        <div className="flex flex-col gap-[10px] bg-tile-bg/70 rounded-[12px] px-[12px] py-[10px]">
          <div className="flex items-center gap-[10px] min-w-0">
            <FileText size={18} strokeWidth={1.8} className="flex-shrink-0 text-accent" />
            <div className="flex-1 min-w-0">
              <div className="font-hanken font-medium text-[14px] text-ink truncate" title={anexo.nome}>{anexo.nome}</div>
              <div className="font-hanken text-[12px] text-text-muted">
                Última versão anexada em {dataHora(anexo.enviado_em) || '—'} · {tamanhoLegivel(anexo.tamanho)}
              </div>
            </div>
          </div>
          {anexo.desatualizado && (
            <div className="flex items-start gap-[7px] font-hanken text-[12.5px] text-accent bg-[rgba(179,28,28,0.07)] rounded-[9px] px-[10px] py-[8px]">
              <TriangleAlert size={15} className="flex-shrink-0 mt-[1px]" />
              {cfg.desatualizado}
            </div>
          )}
          <div className="flex flex-wrap gap-[8px]">
            <Botao variante="primario" Icon={ExternalLink} carregando={abrindo} onClick={abrir}>Abrir</Botao>
            {receita && <Botao Icon={Landmark} onClick={() => window.open(receita, '_blank', 'noopener,noreferrer')}>Emitir na Receita</Botao>}
            {canManage && <Botao Icon={RefreshCw} carregando={enviando} onClick={() => entrada.current?.click()}>Substituir</Botao>}
            {canManage && <Botao variante="perigo" Icon={Trash2} disabled={enviando} onClick={() => setRemovendo(true)}>Remover</Botao>}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-[8px] border border-dashed border-border rounded-[12px] px-[12px] py-[12px]">
          <span className="font-hanken text-[13px] text-text-muted">{cfg.vazio} Aceita PDF, JPG ou PNG, até {cfg.maxMb} MB.</span>
          <div className="flex flex-wrap gap-[8px]">
            {receita && <Botao Icon={Landmark} onClick={() => window.open(receita, '_blank', 'noopener,noreferrer')}>Emitir na Receita</Botao>}
            <Botao variante="primario" Icon={Paperclip} carregando={enviando} onClick={() => entrada.current?.click()}>{cfg.botao}</Botao>
          </div>
        </div>
      )}
      {receita && (
        <p className="m-0 mt-[6px] font-hanken text-[11.5px] text-text-faint">
          “Emitir na Receita” abre o site já com o CNPJ preenchido. Resolva o desafio de segurança, salve o comprovante em PDF e anexe aqui.
        </p>
      )}

      {removendo && (
        <ConfirmDialog
          conf={{
            titulo: cfg.remover,
            mensagem: <>O arquivo “{anexo?.nome}” será apagado desta obra. Dá pra anexar outro depois.</>,
            confirmar: 'Remover',
            perigo: true,
            onConfirmar: remover,
          }}
          onClose={() => setRemovendo(false)}
        />
      )}
    </>
  )
}
