import { useEffect, useState, useRef } from "react";
import ComponentCard from "../components/common/ComponentCard";
import PageBreadcrumb from "../components/common/PageBreadCrumb";
import PageMeta from "../components/common/PageMeta";
import { fetchClient } from '../utils/fetchClient';
import Button from "../components/ui/button/Button";
import { useModal } from "../hooks/useModal";
import { Modal } from "../components/ui/modal";
import Input from "../components/form/input/InputField";
import Label from "../components/form/Label";
import { WhatsAppModel, WhatsAppResponseModel } from "../types/whatsapp";
import WhatsappCardList from "../components/tables/WhatsappCardList";
import { toast } from 'react-hot-toast';

export default function WhatsappPage() {
    const { isOpen, openModal, closeModal } = useModal();
    const [listWhatsapp, setListWhatsapp] = useState<WhatsAppModel[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [formErrors, setFormErrors] = useState<string[]>([]);

    // data form
    const [formName, setFormName] = useState('');

    const hasFetched = useRef(false);

    const handleSave = async () => {
        try {
            setFormErrors([]);
            const payload = {
                name: formName
            };

            await fetchClient('/whatsapp/bot', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            // Refresh the data
            fetchFeatures();

            // Clear form
            setFormName('');

            // Close modal
            closeModal();

            toast.success('Success');

        } catch (err: any) {
            // Handle validation errors from API
            if (err.data && err.data.message) {
                const messages = Array.isArray(err.data.message)
                    ? err.data.message
                    : [err.data.message];
                setFormErrors(messages);
            } else {
                setError(err instanceof Error ? err.message : 'Failed to save data');
            }
        }
    };

    const fetchFeatures = async () => {
        try {
            const response = await fetchClient<WhatsAppResponseModel>('/whatsapp/bot');
            console.log('Fetched:', response);
            setListWhatsapp(response.data.content);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An error occurred');
            console.error(err instanceof Error ? err.message : 'An error occurred');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (hasFetched.current) return; // Prevent multiple fetches
        hasFetched.current = true;

        fetchFeatures();
    }, []);

    return (
        <div>
            <PageMeta
                title="WhatsApp"
                description="WhatsApp"
            />
            <PageBreadcrumb pageTitle="WhatsApp" />

            <div className="space-y-6">
                <ComponentCard title="List of WhatsApp Connections">
                    {loading && <p>Loading...</p>}
                    {error && <p className="text-red-500">{error}</p>}
                    {!loading && !error && <WhatsappCardList content={listWhatsapp} onCreateNew={openModal} />}
                </ComponentCard>
            </div>

            <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[700px] m-4">
                <div className="no-scrollbar relative w-full max-w-[700px] overflow-y-auto rounded-3xl bg-white p-4 dark:bg-gray-900 lg:p-11">
                    <div className="px-2 pr-14">
                        <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
                            Create WhatsApp Connection
                        </h4>
                    </div>
                    <div className="flex flex-col">
                        <div className="custom-scrollbar overflow-y-auto px-2 pb-3 pt-4">
                            {formErrors.length > 0 && (
                                <div className="mb-4">
                                    {formErrors.map((error, index) => (
                                        <p key={index} className="text-red-500 text-sm">{error}</p>
                                    ))}
                                </div>
                            )}
                            <div className="mt-4">
                                <div className="grid grid-cols-1 gap-x-6 gap-y-5">
                                    <div>
                                        <Label>Name</Label>
                                        <Input
                                            type="text"
                                            value={formName}
                                            placeholder="Enter name.."
                                            onChange={(e) => setFormName(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 px-2 mt-6 lg:justify-end">
                            <Button size="sm" variant="outline" onClick={closeModal}>
                                Close
                            </Button>
                            <Button size="sm" onClick={handleSave}>
                                Save
                            </Button>
                        </div>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
