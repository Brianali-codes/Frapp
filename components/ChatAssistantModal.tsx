import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Image,
    Modal,
    Pressable,
    TextInput,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator,
    Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useCustomTheme } from '@/context/ThemeContext';
import { ThemedText } from '@/components/ThemedText';
import DealItem from '@/components/custom/DealItem';
import GiveawayItem from '@/components/custom/GiveawayItem';
import CloseCircle from 'iconsax-react-nativejs/dist/cjs/CloseCircle';
import ArrowCircleRight from 'iconsax-react-nativejs/dist/cjs/ArrowCircleRight';
import Refresh from 'iconsax-react-nativejs/dist/cjs/Refresh';
import {
    BotStep,
    ChatMessage,
    QuickOption,
    getInitialGreeting,
    handleBotAction,
    handleUserText,
} from '@/lib/frappBot';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const BOT_AVATAR = require('@/assets/images/FRAPP_ICON3.png');

export function ChatAssistantModal() {
    const router = useRouter();
    const { themeMode, toggleTheme } = useCustomTheme() as any;
    const isDark = themeMode === 'dark';

    const [visible, setVisible] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [step, setStep] = useState<BotStep>('MAIN_MENU');
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);

    const scrollRef = useRef<ScrollView>(null);

    const modalBg = isDark ? '#1e1e24' : '#ffffff';
    const bubbleBg = isDark ? '#2c2c35' : '#f1f2f6';
    const borderColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';

    useEffect(() => {
        if (visible && messages.length === 0) {
            getInitialGreeting().then((greeting) => setMessages([greeting]));
        }
    }, [visible]);

    const scrollToBottom = () => {
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    };

    const handleResetChat = async () => {
        if (loading) return;
        setStep('MAIN_MENU');
        setInput('');
        const greeting = await getInitialGreeting();
        setMessages([greeting]);
        setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 50);
    };

    const applyBotResult = (result: Awaited<ReturnType<typeof handleBotAction>>) => {
        setStep(result.nextStep);
        setMessages((prev) => [
            ...prev,
            { id: `bot-${Date.now()}`, sender: 'bot', ...result.reply },
        ]);
        scrollToBottom();

        if (result.toggleTheme && typeof toggleTheme === 'function') {
            toggleTheme();
        }
        if (result.navigateTo) {
            setTimeout(() => {
                setVisible(false);
                router.push(result.navigateTo as any);
            }, 450);
        }
    };

    const onOptionPress = async (option: QuickOption) => {
        if (loading) return;
        setMessages((prev) => [
            ...prev,
            { id: `user-${Date.now()}`, sender: 'user', text: option.label },
        ]);
        scrollToBottom();

        setLoading(true);
        const result = await handleBotAction(option.action);
        setLoading(false);
        applyBotResult(result);
    };

    const onSendText = async () => {
        const trimmed = input.trim();
        if (!trimmed || loading) return;

        setInput('');
        setMessages((prev) => [
            ...prev,
            { id: `user-${Date.now()}`, sender: 'user', text: trimmed },
        ]);
        scrollToBottom();

        setLoading(true);
        const result = await handleUserText(trimmed, step);
        setLoading(false);
        applyBotResult(result);
    };

    return (
        <>
            {/* Floating Chat Trigger Button */}
            <Pressable
                onPress={() => setVisible(true)}
                style={{ backgroundColor: '#9333ea', borderColor: 'rgba(255, 255, 255, 0.2)', borderWidth: 1.5 }}
                className="absolute bottom-24 right-5 w-11 h-11 rounded-full items-center justify-center overflow-hidden shadow-lg shadow-purple-500/40 active:opacity-85 z-50"
            >
                <Image
                    source={BOT_AVATAR}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="contain"
                />
            </Pressable>

            {/* Bottom Sheet Chat Modal */}
            <Modal
                visible={visible}
                animationType="slide"
                transparent
                onRequestClose={() => setVisible(false)}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    className="flex-1 justify-end bg-black/50"
                >
                    <Pressable className="flex-1" onPress={() => setVisible(false)} />

                    <View
                        style={{
                            height: SCREEN_HEIGHT * 0.78,
                            backgroundColor: modalBg,
                            borderTopLeftRadius: 28,
                            borderTopRightRadius: 28,
                            borderColor,
                            borderTopWidth: 1,
                        }}
                        className="w-full overflow-hidden"
                    >
                        {/* Header */}
                        <View
                            style={{ borderBottomWidth: 1, borderColor }}
                            className="flex-row items-center justify-between px-5 py-4"
                        >
                            <View className="flex-row items-center gap-2.5">
                                <View className="w-8 h-8 rounded-xl bg-purple-600/20 items-center justify-center overflow-hidden">
                                    <Image
                                        source={BOT_AVATAR}
                                        style={{ width: '100%', height: '100%' }}
                                        resizeMode="contain"
                                    />
                                </View>
                                <View>
                                    <ThemedText className="font-montBlack text-base tracking-tight">
                                        Frapp Assistant
                                    </ThemedText>
                                    <ThemedText className="font-mont text-[11px] text-emerald-500">
                                        ● Local & Instant
                                    </ThemedText>
                                </View>
                            </View>

                            <View className="flex-row items-center gap-3">
                                {messages.length > 1 && (
                                    <Pressable
                                        onPress={handleResetChat}
                                        hitSlop={10}
                                        className="active:opacity-60"
                                    >
                                        <Refresh size="20" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
                                    </Pressable>
                                )}
                                <Pressable onPress={() => setVisible(false)} hitSlop={10} className="active:opacity-60">
                                    <CloseCircle size="24" color={isDark ? '#a1a1aa' : '#71717a'} variant="Broken" />
                                </Pressable>
                            </View>
                        </View>

                        {/* Messages */}
                        <ScrollView
                            ref={scrollRef}
                            className="flex-1 px-4 pt-4"
                            contentContainerStyle={{ paddingBottom: 20 }}
                            showsVerticalScrollIndicator={false}
                        >
                            {messages.map((msg, index) => {
                                const isUser = msg.sender === 'user';
                                const isLastMessage = index === messages.length - 1;
                                const showResetPill = !isUser && isLastMessage && messages.length > 1;
                                const hasOptions = (msg.options && msg.options.length > 0) || showResetPill;

                                return (
                                    <View key={msg.id} className={`mb-4 ${isUser ? 'items-end' : 'items-start'}`}>
                                        <View
                                            style={{
                                                backgroundColor: isUser ? '#9333ea' : bubbleBg,
                                                maxWidth: '88%',
                                            }}
                                            className="px-4 py-3 rounded-2xl"
                                        >
                                            <ThemedText
                                                className={`font-mont text-xs leading-relaxed ${
                                                    isUser ? 'text-white font-montBold' : ''
                                                }`}
                                            >
                                                {msg.text}
                                            </ThemedText>
                                        </View>

                                        {/* Inline Deal / Giveaway Cards */}
                                        {msg.deals && msg.deals.length > 0 && (
                                            <View className="w-full mt-3">
                                                {msg.deals.map((item) =>
                                                    msg.isGiveawayList ? (
                                                        <GiveawayItem key={item.id} giveaway={item} variant="minimal" />
                                                    ) : (
                                                        <DealItem key={item.id} giveaway={item} variant="minimal" />
                                                    )
                                                )}
                                            </View>
                                        )}

                                        {/* Quick-Reply Option Pills + Reset Button */}
                                        {hasOptions && (
                                            <View className="flex-row flex-wrap gap-2 mt-2.5">
                                                {msg.options?.map((opt) => (
                                                    <Pressable
                                                        key={opt.id}
                                                        onPress={() => onOptionPress(opt)}
                                                        style={{
                                                            backgroundColor: isDark
                                                                ? 'rgba(147, 51, 234, 0.16)'
                                                                : 'rgba(147, 51, 234, 0.08)',
                                                            borderColor: 'rgba(147, 51, 234, 0.35)',
                                                            borderWidth: 1,
                                                        }}
                                                        className="px-3.5 py-2 rounded-full active:opacity-70"
                                                    >
                                                        <ThemedText className="font-montBold text-[11px] text-purple-500 dark:text-purple-300">
                                                            {opt.label}
                                                        </ThemedText>
                                                    </Pressable>
                                                ))}

                                                {showResetPill && (
                                                    <Pressable
                                                        onPress={handleResetChat}
                                                        style={{
                                                            backgroundColor: isDark
                                                                ? 'rgba(239, 68, 68, 0.14)'
                                                                : 'rgba(239, 68, 68, 0.08)',
                                                            borderColor: 'rgba(239, 68, 68, 0.35)',
                                                            borderWidth: 1,
                                                        }}
                                                        className="px-3.5 py-2 rounded-full flex-row items-center gap-1.5 active:opacity-70"
                                                    >
                                                        <ThemedText className="font-montBold text-[11px] text-red-500">
                                                            Reset Chat
                                                        </ThemedText>
                                                    </Pressable>
                                                )}
                                            </View>
                                        )}
                                    </View>
                                );
                            })}

                            {loading && (
                                <View className="flex-row items-center gap-2 mb-4 px-2">
                                    <ActivityIndicator size="small" color="#a855f7" />
                                    <ThemedText className="font-mont text-xs opacity-60">
                                        Checking live stores...
                                    </ThemedText>
                                </View>
                            )}
                        </ScrollView>

                        {/* Text Input Bar */}
                        <View
                            style={{
                                borderTopWidth: 1,
                                borderColor,
                                paddingBottom: Platform.OS === 'ios' ? 28 : 14,
                            }}
                            className="flex-row items-center gap-2 px-4 pt-3"
                        >
                            <TextInput
                                value={input}
                                onChangeText={setInput}
                                onSubmitEditing={onSendText}
                                placeholder={
                                    step === 'AWAITING_GAME_SEARCH'
                                        ? 'Enter a game title...'
                                        : 'Type a game or "steam under 5"...'
                                }
                                placeholderTextColor={isDark ? '#71717a' : '#a1a1aa'}
                                style={{
                                    backgroundColor: bubbleBg,
                                    color: isDark ? '#ffffff' : '#18181b',
                                }}
                                className="flex-1 h-11 px-4 rounded-full font-mont text-xs"
                                returnKeyType="send"
                            />
                            <Pressable
                                onPress={onSendText}
                                style={{ backgroundColor: '#9333ea' }}
                                className="w-11 h-11 rounded-full items-center justify-center active:opacity-80"
                            >
                                <ArrowCircleRight size="20" color="#ffffff" variant="Bold" />
                            </Pressable>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </>
    );
}