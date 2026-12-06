import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Paperclip,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';

export const ClientMessagesPage: React.FC = () => {
  const {
    t,
    currentUser,
    clientCompanies,
    accountants,
    clientMessages,
    sendClientMessage,
    markClientMessagesRead,
    addToast,
  } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId);
  const assignedAcc = accountants.find((a) => a.id === company?.assignedAccountantId);

  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<{
    fileName: string;
    fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV';
    fileSize: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const myMessages = clientMessages.filter((m) => m.clientId === clientId);

  useEffect(() => {
    markClientMessagesRead(clientId, 'client');
  }, [clientId, myMessages.length, markClientMessagesRead]);

  const handleAttach = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const f = files[0];
    const extRaw = f.name.split('.').pop()?.toUpperCase() || 'PDF';
    if (!['PDF', 'PNG', 'JPG', 'JPEG', 'CSV'].includes(extRaw)) {
      addToast({
        type: 'error',
        title: 'Format non supporté',
        description: 'Formats acceptés : PDF, PNG, JPG, CSV.',
      });
      return;
    }
    const ext = (extRaw === 'JPEG' ? 'JPG' : extRaw) as 'PDF' | 'PNG' | 'JPG' | 'CSV';
    const kb = Math.max(15, Math.round(f.size / 1024));
    setAttachment({
      fileName: f.name,
      fileType: ext,
      fileSize: kb > 1024 ? `${(kb / 1024).toFixed(1)} Mo` : `${kb} Ko`,
    });
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !attachment) return;
    sendClientMessage({
      clientId,
      content: text.trim() || `Pièce jointe transmise : ${attachment?.fileName}`,
      senderRole: 'client',
      attachment: attachment || undefined,
    });
    setText('');
    setAttachment(null);
  };

  return (
    <div className="space-y-6 animate-fade-slide-up max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          {t.clientPages.messagesTitle}
        </h1>
        <p className="text-sm text-[#64748B] mt-1">{t.clientPages.messagesSubtitle}</p>
      </div>

      <Card padding="none" className="overflow-hidden flex flex-col h-[620px]">
        {/* Conversation Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#172554] text-xs font-semibold text-white">
              {assignedAcc?.name
                .split(' ')
                .map((p) => p[0])
                .slice(0, 2)
                .join('') || 'SB'}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">
                {assignedAcc?.name || 'Sarah Ben Ali'}
              </p>
              <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                <UserCheck className="h-3 w-3 text-[#16A34A]" />
                {assignedAcc?.title || 'Expert-Comptable Senior'} · {assignedAcc?.email}
              </p>
            </div>
          </div>
          <Badge variant="success">Canal sécurisé</Badge>
        </div>

        {/* Messages Thread */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-white">
          {myMessages.map((msg) => {
            const isMine = msg.senderRole === 'client';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    isMine
                      ? 'bg-[#172554] text-white rounded-ee-sm'
                      : 'border border-slate-200 bg-[#F8FAFC] text-[#0F172A] rounded-es-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1">
                    <span
                      className={`text-[11px] font-semibold ${
                        isMine ? 'text-[#93C5FD]' : 'text-[#172554]'
                      }`}
                    >
                      {msg.senderName}
                    </span>
                    <span
                      className={`text-[10px] tabular-nums ${
                        isMine ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {msg.timestamp}
                    </span>
                  </div>
                  <p className="whitespace-pre-line">{msg.content}</p>
                  {msg.attachmentName && (
                    <div
                      className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                        isMine
                          ? 'bg-white/15 text-white'
                          : 'bg-white border border-slate-200 text-[#172554]'
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>{msg.attachmentName}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Composer */}
        <form onSubmit={handleSend} className="border-t border-slate-100 bg-[#F8FAFC] p-4 space-y-2.5">
          {attachment && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs">
              <FileText className="h-3.5 w-3.5 text-[#3B82F6]" />
              <span className="font-semibold text-[#0F172A]">{attachment.fileName}</span>
              <span className="text-[#64748B]">({attachment.fileSize})</span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="text-slate-400 hover:text-[#DC2626]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.csv"
              className="hidden"
              onChange={(e) => handleAttach(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Joindre un document"
              className="rounded-xl border border-slate-200 bg-white p-2.5 text-[#64748B] hover:border-[#3B82F6] hover:text-[#172554] transition-colors"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Écrivez un message à votre comptable..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Envoyer</span>
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
};
