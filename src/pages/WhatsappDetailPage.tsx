import { useParams, useNavigate } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import PageMeta from '../components/common/PageMeta';
import PageBreadcrumb from '../components/common/PageBreadCrumb';
import ComponentCard from '../components/common/ComponentCard';
import { fetchClient } from '../utils/fetchClient';
import Input from "../components/form/input/InputField";
import Button from "../components/ui/button/Button";
import QRCode from 'qrcode';
import { createSocket } from '../utils/socket';
import { useAuth } from '../context/AuthContext';
import { OnSession, WhatsAppDetailResponseModel, WhatsAppModel } from '../types/whatsapp';
import Switch from '../components/form/switch/Switch';
import Select from '../components/form/Select';
import { GeminiResponseModel } from '../types/gemini';
import { toast } from 'react-hot-toast';

interface OptionGeminiType {
    value: string;
    label: string;
}

export default function WhatsappDetailPage() {
    const { id } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [loadingSession, setLoadingSession] = useState(false);

    const [submitting, setSubmitting] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [detail, setDetail] = useState<WhatsAppModel | null>(null);
    const [optionGemini, setOptionGemini] = useState<OptionGeminiType[]>([]);

    const [sessionWa, setSessionWa] = useState<OnSession>();
    const [qrUrl, setQrUrl] = useState<string | null>(null);
    // const chatModal = useModal();

    const [formName, setFormName] = useState('');
    const [formIsDevelopment, setFormIsDevelopment] = useState(true);
    const [formGeminiId, setFormGeminiId] = useState('');
    const [formDebugPhone, setFormDebugPhone] = useState('');

    const socketRef = useRef<ReturnType<typeof createSocket> | null>(null);

    const hasFetched = useRef(false);

    const fetchDetail = async () => {
        try {
            setLoading(true);
            const response = await fetchClient<WhatsAppDetailResponseModel>(`/whatsapp/bot/${id}`);
            console.log('Response:', response);
            if (response.statusCode == 200) {
                setDetail(response.data.content);

                setFormName(response.data.content.name);
                setFormIsDevelopment(response.data.content.isDevelopment);
                setFormGeminiId(
                    response.data.content.gemini && response.data.content.gemini.id
                        ? response.data.content.gemini.id.toString()
                        : ''
                );
                setFormDebugPhone(response.data.content.debugPhone || '');

            }

            const responseGemini = await fetchClient<GeminiResponseModel>('/geminiai');

            if (responseGemini.statusCode == 200 && responseGemini.data.content) {
                const options = responseGemini.data.content.map(item => ({
                    value: String(item.id),
                    label: item.name,
                }));

                setOptionGemini(options)
            }

        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to fetch detail');
            console.error('Error fetching detail:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        const confirmed = window.confirm("Are you sure you want to delete this data?");
        if (!confirmed) return;

        try {
            setDeleting(true);
            setError(null);
            const response = await fetchClient<{ statusCode: number }>(`/whatsapp/bot/${id}`, {
                method: 'DELETE'
            });

            if (response.statusCode === 200) {
                navigate('/whatsapp');
                toast.success('Success to delete data');
            } else {
                toast.error('Failed to delete data');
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
                isDevelopment: formIsDevelopment,
                debugPhone: formDebugPhone === '' ? null : formDebugPhone,
                geminiId: formGeminiId === '' ? null : Number(formGeminiId),
            };

            const response = await fetchClient<WhatsAppDetailResponseModel>(`/whatsapp/bot/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });

            if (response.statusCode === 200) {
                setDetail(response.data.content);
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

    const startConnection = () => {
        if (!id || !detail?.session) return;

        setLoadingSession(true);

        socketRef.current?.emit('requestSession', {
            sessionId: detail?.session
        });
    }

    const stopConnection = () => {
        if (!id || !detail?.session) return;

        const confirmed = window.confirm("Are you sure want to stop this connection?");
        if (!confirmed) return;

        setLoadingSession(true);

        socketRef.current?.emit('requestRemove', {
            sessionId: detail?.session
        });
    }

    const requestStatusSession = () => {
        if (!id || !detail?.session) return;

        setLoadingSession(true);

        socketRef.current?.emit('statusSession', {
            sessionId: detail?.session
        });
    }

    const handleSwitchChange = (checked: boolean) => {
        setFormIsDevelopment(checked)
    };

    const handleSelectGemini = (value: string) => {
        setFormGeminiId(value)
    };

    useEffect(() => {
        if (hasFetched.current) return; // Prevent multiple fetches
        hasFetched.current = true;

        fetchDetail();

    }, [id]);

    useEffect(() => {
        if (!user || !detail) return;

        let isMounted = true; // Untuk mencegah race condition
        const eventSendMessageResponse = `onSession/${detail.session}`;

        const setupSocket = async () => {
            try {
                const token = await user.getIdToken();

                const socket = createSocket('whatsapp');
                socket.auth = { token };
                socket.connect();

                socketRef.current = socket;

                socket.on('connect', () => {
                    console.log('Connected to server');
                });

                socket.on(eventSendMessageResponse, (data: OnSession) => {
                    if (isMounted) {
                        console.log('Message received:', data);

                        if (data.qr && data.qr != '') {
                            QRCode.toDataURL(data.qr).then(setQrUrl).catch(console.error);
                        } else {
                            setQrUrl(null);
                        }

                        setSessionWa(data);
                        setLoadingSession(false);

                    }
                });

                requestStatusSession();

            } catch (err) {
                console.error('Failed to setup socket:', err);
            }
        };

        setupSocket();

        return () => {
            isMounted = false;

            console.log('Cleaning up socket:', eventSendMessageResponse);

            socketRef.current?.off(eventSendMessageResponse); // remove listener
            if (socketRef.current?.connected) {
                socketRef.current.disconnect(); // disconnect socket
            }
            socketRef.current = null;
        };
    }, [user, detail]);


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
                title="WhatsApp"
                description="WhatsApp"
            />

            <PageBreadcrumb
                homeLink='/whatsapp'
                homeLinkText='WhatsApp'
                pageTitle="Detail"
            />

            <div className="space-y-6">
                <ComponentCard title="Detail of Whatsapp Connection">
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
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="grid grid-cols-1 gap-4">

                                        <div className="text-gray-800 dark:text-white/90 mb-2">
                                            {sessionWa?.status === 'connected' ? (

                                                <div className='flex flex-col items-center text-center gap-4'>
                                                    <p className="text-green-600 font-semibold">Connected</p>
                                                    <Button
                                                        size="sm"
                                                        className="ml-2 bg-red-600 hover:bg-red-700 text-white"
                                                        onClick={stopConnection}
                                                        disabled={loadingSession}
                                                    >
                                                        Stop Connections
                                                    </Button>
                                                </div>

                                            ) : sessionWa?.qr && qrUrl ? (

                                                <div className="flex flex-col items-center text-center gap-4">
                                                    <p className="text-blue-500 font-semibold mb-1">
                                                        QR Code detected, please scan it gracefully to continue
                                                    </p>
                                                    <img
                                                        src={qrUrl}
                                                        alt="QR Code"
                                                        className="w-62 h-62 border rounded-lg shadow-md"
                                                    />
                                                </div>

                                            ) : (

                                                <div className="flex items-center justify-center">
                                                    <div className='grid grid-cols-1 gap-4 text-center'>
                                                        <p className="text-yellow-500 font-semibold">Not connected</p>
                                                        <Button
                                                            size="sm"
                                                            onClick={startConnection}
                                                            disabled={loadingSession}
                                                        >
                                                            Start Connections
                                                        </Button>
                                                    </div>
                                                </div>

                                            )}
                                        </div>

                                    </div>

                                    <div>
                                        <div className="grid grid-cols-1 gap-4">

                                            <div>
                                                <h2 className="text-lg font-medium text-gray-800 dark:text-white/90 mb-2">
                                                    Session Id
                                                </h2>
                                                <Input
                                                    type="text"
                                                    value={detail.session}
                                                    disabled
                                                />
                                            </div>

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
                                                    Connect Gemini Ai
                                                </h2>
                                                <Select
                                                    options={optionGemini}
                                                    placeholder="OFF"
                                                    defaultValue={formGeminiId}
                                                    onChange={handleSelectGemini}
                                                    className="dark:bg-dark-900"
                                                />
                                            </div>

                                            <div className='pt-5'>
                                                <Switch
                                                    label={formIsDevelopment ? "Testing" : "Live"}
                                                    defaultChecked={formIsDevelopment}
                                                    onChange={handleSwitchChange}
                                                    color={"gray"}
                                                />
                                            </div>

                                            <div className={formIsDevelopment ? '' : 'hidden'}>
                                                <h2 className="text-lg font-medium text-gray-800 dark:text-white/90 mb-2">
                                                    Debug Phone (WhatsApp)
                                                </h2>
                                                <Input
                                                    type="text"
                                                    value={formDebugPhone}
                                                    placeholder="628xxxxxxxxxx"
                                                    onChange={(e) => setFormDebugPhone(e.target.value)}
                                                />
                                            </div>

                                            <div className="flex gap-2">
                                                <Button
                                                    size="sm"
                                                    onClick={handleSave}
                                                    disabled={!formName}
                                                >
                                                    {submitting ? 'Saving...' : 'Update'}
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
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </ComponentCard>
            </div>

        </>
    );
}
