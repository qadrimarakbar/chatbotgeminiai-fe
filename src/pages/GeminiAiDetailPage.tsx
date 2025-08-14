import { useParams, useNavigate } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import PageMeta from '../components/common/PageMeta';
import PageBreadcrumb from '../components/common/PageBreadCrumb';
import ComponentCard from '../components/common/ComponentCard';
import { fetchClient } from '../utils/fetchClient';
import { GeminiDetailResponseModel, GeminiModel } from '../types/gemini';
import Input from "../components/form/input/InputField";
import TextArea from "../components/form/input/TextArea";
import Button from "../components/ui/button/Button";
import { Modal } from "../components/ui/modal";
import { useModal } from "../hooks/useModal";
import { createSocket } from '../utils/socket';
import { useAuth } from '../context/AuthContext';
import { ChatMessage, MessageResponse } from '../types/chat';
import { toast } from 'react-hot-toast';

export default function GeminiAiDetailPage() {
    const { id } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [detail, setDetail] = useState<GeminiModel | null>(null);
    const chatModal = useModal();

    const [formName, setFormName] = useState('');
    const [formInstruction, setFormInstruction] = useState('');
    const [formLoadHistorical, setFormLoadHistorical] = useState(0);
    const [formModel, setFormModel] = useState('');
    const [formGeminiApiKey, setFormGeminiApiKey] = useState('');

    const [tesMessageInput, setTesMessageInput] = useState('');
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const socketRef = useRef<ReturnType<typeof createSocket> | null>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const eventSendMessageResponse = `sendMessageResponse/${user?.uid}`;

    const hasFetched = useRef(false);

    const fetchDetail = async () => {
        try {
            setLoading(true);
            const response = await fetchClient<GeminiDetailResponseModel>(`/geminiai/${id}`);
            // console.log('Response:', response);
            if (response.statusCode == 200) {
                setDetail(response.data.content);
                setFormName(response.data.content.name);
                setFormInstruction(response.data.content.instruction);
                setFormLoadHistorical(response.data.content.loadHistorical || 0);
                setFormModel(response.data.content.model || '');
                setFormGeminiApiKey(response.data.content.apiKey || '');
            }

        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to fetch detail');
            console.error('Error fetching detail:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        const confirmed = window.confirm("Are you sure you want to delete this Gemini AI feature?");
        if (!confirmed) return;

        try {
            setDeleting(true);
            setError(null);
            const response = await fetchClient<{ statusCode: number }>(`/geminiai/${id}`, {
                method: 'DELETE'
            });

            if (response.statusCode === 200) {
                navigate('/gemini-ai');
                toast.success('Success to delete data');
            } else {
                throw new Error('Failed to delete');
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to delete data');
        } finally {
            setDeleting(false);
        }
    }

    const handleSave = async () => {
        try {
            setSubmitting(true);
            setError(null);
            const payload = {
                name: formName,
                instruction: formInstruction,
                loadHistorical: formLoadHistorical,
                model: formModel,
                apiKey: formGeminiApiKey
            };

            const response = await fetchClient<GeminiDetailResponseModel>(`/geminiai/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });

            if (response.statusCode === 200) {
                // Update local state with new detail
                setDetail(response.data.content);
                setFormName(response.data.content.name);
                setFormInstruction(response.data.content.instruction);
                setFormLoadHistorical(response.data.content.loadHistorical || 0);
                setFormModel(response.data.content.model || '');
                setFormGeminiApiKey(response.data.content.apiKey || '');

                toast.success(response.message);
            } else {
                throw new Error('Failed to update detail');
            }
        } catch (err: any) {
            toast.error(err?.data?.message?.join('\n') || "Something wrong!");
        } finally {
            setSubmitting(false);
        }
    }

    const connectSocket = async () => {
        if (user) {
            const token = await user.getIdToken();

            socketRef.current = createSocket('gemini');
            socketRef.current.auth = { token };
            socketRef.current.connect();

            socketRef.current.on('connect', () => {
                // console.log('Connected to server');
            });

            socketRef.current.on(eventSendMessageResponse, (data: MessageResponse) => {
                // console.log('Message received:', data);
                setMessages(prev => [...prev, {
                    id: Date.now().toString(),
                    content: data.message,
                    isBot: true,
                    timestamp: new Date()
                }]);
            });
        }
    };

    const sendMessage = () => {
        if (!tesMessageInput.trim() || !user) return;

        // Add user message to chat
        setMessages(prev => [...prev, {
            id: Date.now().toString(),
            content: tesMessageInput,
            isBot: false,
            timestamp: new Date()
        }]);

        socketRef.current?.emit('sendMessage', {
            geminiId: id,
            sessionChat: user.uid,
            prompt: tesMessageInput,
        });

        setTesMessageInput('');
    };

    useEffect(() => {
        if (hasFetched.current) return; // Prevent multiple fetches
        hasFetched.current = true;

        fetchDetail();
        connectSocket();

        // Cleanup function unmount
        return () => {
            socketRef.current?.off(eventSendMessageResponse); // clear listener
            if (socketRef.current?.connected) {
                socketRef.current?.disconnect();
            }
        };

    }, [id]);

    if (loading) {
        return <div className="flex justify-center items-center min-h-[400px]">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 dark:border-white"></div>
        </div>;
    }

    if (error) {
        return <div className="text-red-500 p-4 text-center">{error}</div>;
    }

    return (
        <>
            <PageMeta
                title="Gemini AI Project Detail"
                description="Project detail page for Gemini AI project"
            />

            <PageBreadcrumb
                homeLink='/'
                homeLinkText='Gemini Ai'
                pageTitle="Detail"
            />

            <div className="space-y-6">
                <ComponentCard title="Detail of Gemini AI Features">
                    {detail && (
                        <>
                            <div className="mb-8 border-b border-gray-200 dark:border-gray-700 pb-4">
                                <div className="grid grid-cols-2 gap-4 pt-4 dark:border-gray-700">
                                    <div>
                                        <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">
                                            Created At
                                        </h3>
                                        <p className="mt-1 text-sm text-gray-900 dark:text-white">
                                            {new Date(detail.createdAt).toLocaleString()}
                                        </p>
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">
                                            Last Updated
                                        </h3>
                                        <p className="mt-1 text-sm text-gray-900 dark:text-white">
                                            {new Date(detail.updatedAt).toLocaleString()}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <h2 className="text-lg font-medium text-gray-800 dark:text-white/90 mb-2">
                                            Name
                                        </h2>
                                        <Input
                                            type="text"
                                            value={formName}
                                            placeholder="Enter feature name"
                                            onChange={(e) => setFormName(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-medium text-gray-800 dark:text-white/90 mb-2">
                                            Model (Gemini AI)
                                        </h2>
                                        <Input
                                            type="text"
                                            value={formModel}
                                            placeholder="Enter model name"
                                            onChange={(e) => setFormModel(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-medium text-gray-800 dark:text-white/90 mb-2">
                                            Conversation History
                                        </h2>
                                        <Input
                                            type="number"
                                            value={formLoadHistorical}
                                            placeholder="Enter number of historical messages to load"
                                            onChange={(e) => setFormLoadHistorical(Number(e.target.value))}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1">
                                    <div>
                                        <h2 className="text-lg font-medium text-gray-800 dark:text-white/90 mb-2">
                                            Gemini API Key
                                        </h2>
                                        <Input
                                            type="text"
                                            value={formGeminiApiKey}
                                            placeholder="Enter api key"
                                            onChange={(e) => setFormGeminiApiKey(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <h2 className="text-lg font-medium text-gray-800 dark:text-white/90 mb-2">
                                        Instruction
                                    </h2>
                                    <TextArea
                                        value={formInstruction}
                                        onChange={(value) => setFormInstruction(value)}
                                        rows={16}
                                    />
                                </div>

                                <div className="flex gap-2">
                                    <Button
                                        size="sm"
                                        onClick={handleSave}
                                        disabled={!formName || !formInstruction || submitting}
                                    >
                                        {submitting ? 'Saving...' : 'Update'}
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="ml-2"
                                        onClick={chatModal.openModal}
                                    >
                                        Chat Simulation
                                    </Button>
                                    <Button
                                        size="sm"
                                        className="ml-2 bg-red-600 hover:bg-red-700 text-white"
                                        onClick={handleDelete}
                                        disabled={deleting}
                                    >
                                        {deleting ? 'Deleting...' : 'Delete'}
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </ComponentCard>
            </div>

            <Modal isOpen={chatModal.isOpen} onClose={chatModal.closeModal} className="h-[65vh] w-full max-w-[90vw] md:max-w-[700px] mx-auto my-4">
                <div className="no-scrollbar relative w-full h-full rounded-2xl bg-white dark:bg-gray-900 p-4 sm:p-6 lg:p-8">
                    <div className="top-0 z-10 bg-white dark:bg-gray-900 pb-4 mb-4 border-b border-gray-200 dark:border-gray-700">
                        <h4 className="text-xl sm:text-2xl font-semibold text-gray-800 dark:text-white/90 pr-8">
                            Chat simulation for {detail?.name || 'Gemini AI Feature'}
                        </h4>
                    </div>

                    <div className="h-[50vh] overflow-y-auto p-4 mb-4">
                        {messages.map((message) => (
                            <div
                                key={message.id}
                                className={`flex ${message.isBot ? 'justify-start' : 'justify-end'}`}
                            >
                                <div
                                    className={`mb-4 max-w-[80%] rounded-2xl px-4 py-3 ${message.isBot
                                        ? 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-white'
                                        : 'bg-blue-500 text-white'
                                        }`}
                                >
                                    <div className="break-words text-sm sm:text-base">
                                        {message.content}
                                    </div>
                                    <div
                                        className={`mt-1 text-[10px] ${message.isBot
                                            ? 'text-gray-500 dark:text-gray-400'
                                            : 'text-blue-100'
                                            }`}
                                    >
                                        {message.timestamp.toLocaleTimeString([], {
                                            hour: '2-digit',
                                            minute: '2-digit'
                                        })}
                                    </div>
                                </div>
                            </div>
                        ))}

                        {messages.length === 0 && (
                            <div className="flex items-center justify-center h-32 text-gray-500 dark:text-gray-400">
                                Start a conversation by typing a message below
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    <div className="bottom-0 left-0 right-0 bg-white dark:bg-gray-900 pt-4 border-t border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-2">
                            <div className="flex-1">
                                <Input
                                    type="text"
                                    value={tesMessageInput}
                                    placeholder="Type your message..."
                                    onChange={(e) => setTesMessageInput(e.target.value)}
                                />
                            </div>
                            <Button size="sm" onClick={sendMessage} disabled={!tesMessageInput.trim()}>
                                Send
                            </Button>
                        </div>
                    </div>
                </div>
            </Modal>
        </>
    );
}
