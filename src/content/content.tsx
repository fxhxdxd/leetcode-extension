// All console.log statements removed for production cleanliness

import React, { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import {
  Copy,
  EllipsisVertical,
  Eraser,
  Send,
  Settings,
} from 'lucide-react'
import logo from '@/assets/logo.png';
import { Highlight, themes } from 'prism-react-renderer'
import { Input } from '@/components/ui/input'
import { SYSTEM_PROMPT } from '@/constants/prompt'
import { extractCode, extractTopSolution } from './util'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

import { cn } from '@/lib/utils'
import { Card, CardContent, CardFooter } from '@/components/ui/card'

import { ModalService } from '@/services/ModalService'
import { useChromeStorage } from '@/hooks/useChromeStorage'
import { ChatHistory, parseChatHistory } from '@/interface/chatHistory'
import { VALID_MODELS, ValidModel } from '@/constants/valid_modals'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { LIMIT_VALUE } from '@/lib/indexedDB'
import { useIndexDB } from '@/hooks/useIndexDB'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import { Skeleton } from '@/components/ui/skeleton'

interface ChatBoxProps {
  visible: boolean
  context: {
    problemStatement: string
  }
  model: ValidModel
  apikey: string
  heandelModel: (v: ValidModel) => void
  selectedModel: ValidModel | undefined
}

const ChatBox: React.FC<ChatBoxProps> = ({
  context,
  visible,
  model,
  apikey,
  heandelModel,
  selectedModel,
}) => {
  // Quick test to see what's available on the page
  if (visible) {
    const allElements = document.querySelectorAll('*')
  }
  
  const [value, setValue] = React.useState('')
  const [chatHistory, setChatHistory] = React.useState<ChatHistory[]>([])
  const [priviousChatHistory, setPreviousChatHistory] = React.useState<
    ChatHistory[]
  >([])
  const [isResponseLoading, setIsResponseLoading] =
    React.useState<boolean>(false)
  // const chatBoxRef = useRef<HTMLDivElement>(null)

  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const lastMessageRef = useRef<HTMLDivElement>(null)

  const [offset, setOffset] = React.useState<number>(0)
  const [totalMessages, setTotalMessages] = React.useState<number>(0)
  const [isPriviousMsgLoading, setIsPriviousMsgLoading] =
    React.useState<boolean>(false)
  const [username, setUsername] = React.useState<string>('there')
  const { fetchChatHistory, saveChatHistory } = useIndexDB()

  const getProblemName = () => {
    const url = window.location.href
    const match = /\/problems\/([^/]+)/.exec(url)
    return match ? match[1] : 'Unknown Problem'
  }



  const problemName = getProblemName()
  const inputFieldRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (lastMessageRef.current && !isPriviousMsgLoading) {
      lastMessageRef.current.scrollIntoView({ behavior: 'smooth' })
    }
    setTimeout(() => {
      inputFieldRef.current?.focus()
    }, 0)
  }, [chatHistory, isResponseLoading, visible])

  // Effect to update username when component mounts and periodically check
  useEffect(() => {
    
    const updateUsername = () => {
      
      // First, try to get username from chrome storage (if it was stored from profile page)
      chrome.storage.local.get(['leetcode_username'], (result) => {
        if (result.leetcode_username) {
          if (result.leetcode_username !== username) {
            setUsername(result.leetcode_username)
          }
        } else {
          
          // Try the exact selector from the problem page - username in anchor tag
          const nameLinks = document.querySelectorAll('a[href^="/u/"]')
          
          for (let i = 0; i < nameLinks.length; i++) {
            const link = nameLinks[i]
            
            if (link.textContent?.trim() && link.textContent.trim().length > 0 && link.textContent.trim() !== '…') {
              const foundUsername = link.textContent.trim()
              if (foundUsername !== username) {
                setUsername(foundUsername)
              }
              return
            }
          }

          // Try fallback selectors
          const possibleSelectors = [
            '[data-testid="profile-dropdown"] span',
            '[data-testid="user-menu"] span',
            'a[href*="/profile/"] span',
            '[data-testid="avatar"] + span',
            '.username',
            '[data-testid="profile-section"] span'
          ]

          for (const selector of possibleSelectors) {
            const element = document.querySelector(selector)
            if (element && element.textContent?.trim()) {
              const foundUsername = element.textContent.trim()
              if (foundUsername !== username) {
                setUsername(foundUsername)
              }
              return
            }
          }

          // Fallback: try to extract from URL if on profile page
          const profileMatch = /\/profile\/([^/]+)/.exec(window.location.href)
          if (profileMatch && profileMatch[1] !== username) {
            setUsername(profileMatch[1])
            return
          }

        }
      })
    }

    // Update immediately
    updateUsername()

    // Check again after a short delay to handle dynamic loading
    const timeoutId = setTimeout(updateUsername, 1000)
    
    // Set up periodic checking
    const intervalId = setInterval(updateUsername, 2000)

    return () => {
      clearTimeout(timeoutId)
      clearInterval(intervalId)
    }
  }, []) // Remove username dependency to avoid infinite loops

  const heandelClearChat = async () => {
    const { clearChatHistory } = useIndexDB()
    await clearChatHistory(problemName)
    setChatHistory([])
    setPreviousChatHistory([])
  }

  /**
   * Handles the generation of an AI response.
   *
   * This function performs the following steps:
   * 1. Initializes a new instance of `ModalService`.
   * 2. Selects a modal using the provided model and API key.
   * 3. Determines the programming language from the UI.
   * 4. Extracts the user's current code from the document.
   * 5. Modifies the system prompt with the problem statement, programming language, and extracted code.
   * 6. Generates a response using the modified system prompt.
   * 7. Updates the chat history with the generated response or error message.
   * 8. Scrolls the chat box into view.
   *
   * @async
   * @function handleGenerateAIResponse
   * @returns {Promise<void>} A promise that resolves when the AI response generation is complete.
   */
  const handleGenerateAIResponse = async (): Promise<void> => {
    const modalService = new ModalService()

    modalService.selectModal(model, apikey)

    let programmingLanguage = 'UNKNOWN'

    const changeLanguageButton = document.querySelector(
      'button.rounded.items-center.whitespace-nowrap.inline-flex.bg-transparent.dark\\:bg-dark-transparent.text-text-secondary.group'
    )
    if (changeLanguageButton) {
      if (changeLanguageButton.textContent)
        programmingLanguage = changeLanguageButton.textContent
    }
    const userCurrentCodeContainer = document.querySelectorAll('.view-line')

    const extractedCode = extractCode(userCurrentCodeContainer)

    // Extract the top solution from the Solutions section
    const topSolution = extractTopSolution() || ''
    
    // Update the system prompt to include the top solution
    const systemPromptModified = SYSTEM_PROMPT.replace(
      /{{problem_statement}}/gi,
      context.problemStatement
    )
      .replace(/{{programming_language}}/g, programmingLanguage)
      .replace(/{{user_code}}/g, extractedCode)
      .replace(/{{top_solution}}/g, topSolution)

    const PCH = parseChatHistory(chatHistory)

    const { error, success } = await modalService.generate({
      prompt: `${value}`,
      systemPrompt: systemPromptModified,
      messages: PCH,
      extractedCode: extractedCode,
    })

    if (error) {
      const errorMessage: ChatHistory = {
        role: 'assistant',
        content: error.message,
      }
      await saveChatHistory(problemName, [
        ...priviousChatHistory,
        { role: 'user', content: value },
        errorMessage,
      ])
      setPreviousChatHistory((prev) => [...prev, errorMessage])
      setChatHistory((prev) => {
        const updatedChatHistory: ChatHistory[] = [...prev, errorMessage]
        return updatedChatHistory
      })
      lastMessageRef.current?.scrollIntoView({ behavior: 'smooth' })
    }

    if (success) {
      const res: ChatHistory = {
        role: 'assistant',
        content: success,
      }
      await saveChatHistory(problemName, [
        ...priviousChatHistory,
        { role: 'user', content: value },
        res,
      ])
      setPreviousChatHistory((prev) => [...prev, res])
      setChatHistory((prev) => [...prev, res])
      setValue('')
      lastMessageRef.current?.scrollIntoView({ behavior: 'smooth' })
    }

    setIsResponseLoading(false)
    setTimeout(() => {
      inputFieldRef.current?.focus()
    }, 0)
  }

  const loadInitialChatHistory = async () => {
    const { totalMessageCount, chatHistory, allChatHistory } =
      await fetchChatHistory(problemName, LIMIT_VALUE, 0)
    setPreviousChatHistory(allChatHistory || [])

    setTotalMessages(totalMessageCount)
    setChatHistory(chatHistory)
    setOffset(LIMIT_VALUE)
  }

  useEffect(() => {
    loadInitialChatHistory()
  }, [problemName])

  const loadMoreMessages = async () => {
    if (totalMessages < offset) {
      return
    }
    setIsPriviousMsgLoading(true)
    const { chatHistory: moreMessages } = await fetchChatHistory(
      problemName,
      LIMIT_VALUE,
      offset
    )

    if (moreMessages.length > 0) {
      setChatHistory((prev) => [...moreMessages, ...prev]) // Correctly merge the new messages with the previous ones
      setOffset((prevOffset) => prevOffset + LIMIT_VALUE)
    }

    setTimeout(() => {
      setIsPriviousMsgLoading(false)
    }, 500)
  }

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget
    if (target.scrollTop === 0) {
      loadMoreMessages()
    }
  }

  const onSendMessage = async (value: string) => {
    setIsResponseLoading(true)
    const newMessage: ChatHistory = { role: 'user', content: value }

    setPreviousChatHistory((prev) => {
      return [...prev, newMessage]
    })
    setChatHistory([...chatHistory, newMessage])

    lastMessageRef.current?.scrollIntoView({ behavior: 'smooth' })
    handleGenerateAIResponse()
  }

  if (!visible) {
    return <></>
  }

  const logoUrl = chrome.runtime.getURL(logo);
  return (
    <Card className="mb-2 ">
      <div className="flex gap-2 items-center justify-between h-20 rounded-t-lg p-4">
        <div className="flex gap-4 items-center justify-start">
          <div className="bg-background rounded-full p-2">
            <img src={logoUrl} alt="Logo" className="h-12 w-12 object-contain rounded-full" />
          </div>
          <div>
            <h3 className="font-bold text-4xl pt-2 ml-[-8px]">Hey <span className="bg-gradient-to-r from-orange-400 to-orange-700 bg-clip-text text-transparent">{username}</span>! 👋</h3>
            <h6 className="font-normal text-xs">Stuck on a problem? Ask me</h6>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="tertiary" size={'icon'}>
              <EllipsisVertical size={18} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel className="flex items-center">
              <Settings size={16} strokeWidth={1.5} className="mr-2" /> Settings
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <img src={logoUrl} alt="Logo" className="h-4 w-4 object-contain rounded-full inline-block mr-1" /> Change Model
                </DropdownMenuSubTrigger>
                <DropdownMenuPortal>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup
                      value={selectedModel}
                      onValueChange={(v) => heandelModel(v as ValidModel)}
                    >
                      {VALID_MODELS.map((modelOption) => (
                        <DropdownMenuRadioItem
                          key={modelOption.name}
                          value={modelOption.name}
                        >
                          {modelOption.display}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuPortal>
              </DropdownMenuSub>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={heandelClearChat}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor =
                  'rgb(185 28 28 / 0.35)')
              }
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '')}
            >
              <Eraser size={14} strokeWidth={1.5} /> Clear Chat
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <CardContent className="p-2">
        {chatHistory.length > 0 ? (
          <ScrollArea
            className="space-y-4 h-[400px] w-[400px] p-2"
            ref={scrollAreaRef}
            onScroll={handleScroll}
          >
            {totalMessages > offset && (
              <div className="flex w-full items-center justify-center">
                <Button
                  className="text-sm p-1 m-x-auto bg-transpernent text-white hover:bg-transpernent"
                  onClick={loadMoreMessages}
                >
                  Load Previous Messages
                </Button>
              </div>
            )}
            {chatHistory.map((message, index) => (
              <React.Fragment key={index}>
              <div
                className={cn(
                  'flex w-max max-w-[75%] flex-col gap-2 px-3 py-2 text-sm my-4',
                  message.role === 'user'
                      ? 'ml-auto bg-gradient-to-r from-amber-50 to-amber-100 text-black rounded-bl-lg rounded-tl-lg rounded-tr-lg '
                      : 'bg-gradient-to-r from-orange-200 to-orange-300 text-black rounded-br-lg rounded-tl-lg rounded-tr-lg'
                )}
              >
                <>
                  <div className="max-w-80 markdown-content">
                      <ReactMarkdown 
                        rehypePlugins={[rehypeRaw]} 
                        remarkPlugins={[remarkGfm]}
                      >
                    {typeof message.content === 'string'
                        ? removeMarkdownLinks(message.content)
                          : [
                              removeMarkdownLinks(message.content.feedback),
                              Array.isArray(message.content.hints) && message.content.hints.length > 0
                                ? '\n' + message.content.hints.map(hint => removeMarkdownLinks(hint)).join('\n')
                                : ''
                            ].join('')}
                      </ReactMarkdown>
                    </div>
                    {/* Render links separately for assistant messages */}
                    {message.role === 'assistant' && (
                      <div className="flex flex-col gap-2 mt-2">
                        {(typeof message.content === 'string'
                          ? extractMarkdownLinks(message.content)
                          : [
                              ...extractMarkdownLinks(message.content.feedback),
                              ...(Array.isArray(message.content.hints)
                                ? message.content.hints.flatMap(extractMarkdownLinks)
                                : [])
                            ]
                          ).map((link, i) => (
                            <a
                              key={i}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 underline font-medium hover:text-blue-800 transition-colors text-sm px-2 py-1 rounded"
                              style={{ background: 'none', display: 'inline-block', wordBreak: 'break-all' }}
                            >
                              {link.label}
                            </a>
                          ))}
                      </div>
                    )}
                  </>
                </div>
                {!(typeof message.content === 'string') && message.content?.snippet && (
                  (() => {
                    // Extract complexity lines and explanations from code block
                    const { code, complexities } = extractComplexityAndExplanationsFromCodeBlock(message.content.snippet);
                    // Only show code section if cleaned code is non-empty
                    const hasCode = code.replace(/\s+/g, '').length > 0;
                    return (
                      <div className="flex w-max max-w-[75%] flex-col gap-2 px-2 py-1 text-sm my-2 text-black rounded-br-lg rounded-tl-lg rounded-tr-lg">
                        {/* Render extracted complexity lines and explanations as plain text above the code block */}
                        {complexities.length > 0 && (
                          <div className="mb-1 flex flex-col gap-1">
                            {complexities.map((c: { label: string, explanation: string }, i: number) => (
                              <div key={i}>
                                <div className="text-xs text-orange-900 leading-tight">
                                  <strong>{c.label}</strong>
                                </div>
                                {c.explanation && <div className="text-xs text-black leading-tight mb-1">{c.explanation}</div>}
                              </div>
                            ))}
                          </div>
                        )}
                        {hasCode && (
                          <Accordion type="multiple">
                            <AccordionItem value="item-2" className="max-w-80">
                              <AccordionTrigger className="border border-white text-white bg-transparent rounded px-2 py-1 text-sm">Code</AccordionTrigger>
                              <AccordionContent>
                                <div className="mt-4 rounded-md code-dropdown-bg">
                                  <div className="relative">
                                    <Copy
                                      onClick={() => {
                                        if (typeof message.content !== 'string')
                                          navigator.clipboard.writeText(
                                            `${message.content?.snippet}`
                                          )
                                      }}
                                      className="absolute right-2 top-2 h-4 w-4"
                                    />
                                    <ReactMarkdown rehypePlugins={[rehypeRaw]}>
                                      {`\`\`\`${message.content?.programmingLanguage?.toLowerCase() || 'javascript'}\n${code || ''}\`\`\``}
                                    </ReactMarkdown>
                                  </div>
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                        )}
                      </div>
                    );
                  })()
                )}
              </React.Fragment>
            ))}
            {isResponseLoading && (
              <div className="flex w-max max-w-[75%] flex-col my-2">
                <SkeletonCard />
              </div>
            )}
            <div ref={lastMessageRef} />
          </ScrollArea>
        ) : (
          <div>
            <p className="flex items-center justify-center h-[410px] w-[400px] text-center space-y-4">
              No messages yet.
            </p>
          </div>
        )}
      </CardContent>
      <CardFooter className="flex flex-col space-y-4">
        {/* Predefined Options Buttons */}
        <div className="grid grid-cols-2 gap-2 w-full">
          <Button
            type="button"
            variant="outline"
            size="small"
            className="text-xs h-8 py-1 px-2 text-left w-full justify-start bg-gradient-to-r from-orange-200 to-orange-300 bg-clip-text text-transparent border-orange-300"
            onClick={() => setValue("Can you explain this problem in simple terms?")}
            disabled={isResponseLoading}
          >
            Explain problem
          </Button>
          <Button
            type="button"
            variant="outline"
            size="small"
            className="text-xs h-8 py-1 px-2 text-left w-full justify-start bg-gradient-to-r from-orange-200 to-orange-300 bg-clip-text text-transparent border-orange-300"
            onClick={() => setValue("What's the time and space complexity of the best solution?")}
            disabled={isResponseLoading}
          >
            Time & space complexity
          </Button>
          <Button
            type="button"
            variant="outline"
            size="small"
            className="text-xs h-8 py-1 px-2 text-left w-full justify-start bg-gradient-to-r from-orange-200 to-orange-300 bg-clip-text text-transparent border-orange-300"
            onClick={() => setValue("Can you review my code and suggest improvements?")}
            disabled={isResponseLoading}
          >
            Review my code
          </Button>
          <Button
            type="button"
            variant="outline"
            size="small"
            className="text-xs h-8 py-1 px-2 text-left w-full justify-start bg-gradient-to-r from-orange-200 to-orange-300 bg-clip-text text-transparent border-orange-300"
            onClick={() => setValue("Help me debug this code - it's not working as expected")}
            disabled={isResponseLoading}
          >
            Debug my code
          </Button>
          <Button
            type="button"
            variant="outline"
            size="small"
            className="text-xs h-8 py-1 px-2 text-left w-full justify-start bg-gradient-to-r from-orange-200 to-orange-300 bg-clip-text text-transparent border-orange-300"
            onClick={() => setValue("Give me hints without revealing the complete solution")}
            disabled={isResponseLoading}
          >
            Give me hints
          </Button>
          <Button
            type="button"
            variant="outline"
            size="small"
            className="text-xs h-8 py-1 px-2 text-left w-full justify-start bg-gradient-to-r from-orange-200 to-orange-300 bg-clip-text text-transparent border-orange-300"
            onClick={() => setValue("How can I optimize my solution further?")}
            disabled={isResponseLoading}
          >
            Optimize solution
          </Button>
        </div>
        
        {/* Message Input Form */}
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (value.trim().length === 0) return
            onSendMessage(value)
            setValue('')
          }}
          className="flex w-full items-center space-x-2"
        >
          <Input
            id="message"
            placeholder="Type your message..."
            className="flex-1"
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            disabled={isResponseLoading}
            required
            ref={inputFieldRef}
          />
          <Button
            type="submit"
            className="bg-gradient-to-r from-green-600 to-green-900 rounded-lg text-white"
            size="icon"
            disabled={value.length === 0}
          >
            <Send className="h-4 w-4" />
            <span className="sr-only">Send</span>
          </Button>
        </form>
      </CardFooter>
    </Card>
  )
}

const ContentPage: React.FC = () => {
  const [chatboxExpanded, setChatboxExpanded] = React.useState<boolean>(false)

  const metaDescriptionEl = document.querySelector('meta[name=description]')
  const problemStatement = metaDescriptionEl?.getAttribute('content') as string

  const [modal, setModal] = React.useState<ValidModel | null | undefined>(null)
  const [apiKey, setApiKey] = React.useState<string | null | undefined>(null)
  const [selectedModel, setSelectedModel] = React.useState<ValidModel>()

  const ref = useRef<HTMLDivElement>(null)

  const handleDocumentClick = (e: MouseEvent) => {
    if (
      ref.current &&
      e.target instanceof Node &&
      !ref.current.contains(e.target)
    ) {
      // if (chatboxExpanded) setChatboxExpanded(false)
    }
  }

  // Function to load storage data
  const loadStorageData = async () => {
    const { getKeyModel, selectModel } = useChromeStorage()
    const { model, apiKey } = await getKeyModel(await selectModel())

    setModal(model)
    setApiKey(apiKey)
  }

  React.useEffect(() => {
    document.addEventListener('click', handleDocumentClick)
    return () => {
      document.removeEventListener('click', handleDocumentClick)
    }
  }, [])

  // Load storage data on mount
  React.useEffect(() => {
    loadStorageData()
  }, [])

  // Listen for messages from popup to reload storage
  React.useEffect(() => {
    const handleMessage = (message: any, sender: chrome.runtime.MessageSender, sendResponse: () => void) => {
      if (message.action === 'reloadStorage') {
        loadStorageData()
      }
      if (message.action === 'openChatbox') {
        setChatboxExpanded(true)
      }
      return false
    }

    chrome.runtime.onMessage.addListener(handleMessage)
    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage)
    }
  }, [])

  const heandelModel = (v: ValidModel) => {
    if (v) {
      const { setSelectModel } = useChromeStorage()
      setSelectModel(v)
      setSelectedModel(v)
    }
  }

  React.useEffect(() => {
    const loadChromeStorage = async () => {
      if (!chrome) return

      const { selectModel } = useChromeStorage()

      setSelectedModel(await selectModel())
    }

    loadChromeStorage()
  }, [])

  const logoUrl = chrome.runtime.getURL(logo);
  return (
    <div
      ref={ref}
      className="dark z-50"
      style={{
        position: 'fixed',
        bottom: '30px',
        right: '30px',
      }}
    >
      {!modal || !apiKey ? (
        !chatboxExpanded ? null : (
          <>
            <Card className="mb-5">
              <CardContent className="h-[500px] grid place-items-center">
                <div className="grid place-items-center gap-4">
                  {!selectedModel && (
                    <>
                      <p className="text-center">
                        Please configure the extension before using this
                        feature.
                      </p>
                      <Button
                        onClick={() => {
                          chrome.runtime.sendMessage({ action: 'openPopup' })
                        }}
                      >
                        configure
                      </Button>
                    </>
                  )}
                  {selectedModel && (
                    <>
                      <p>
                        We couldn't find any API key for selected model{' '}
                        <b>
                          <u>{selectedModel}</u>
                        </b>
                      </p>
                      <p>you can select another models</p>
                      <Select
                        onValueChange={(v: ValidModel) => heandelModel(v)}
                        value={selectedModel}
                      >
                        <SelectTrigger className="w-56">
                          <SelectValue placeholder="Select a model" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectLabel>Model</SelectLabel>
                            <SelectSeparator />
                            {VALID_MODELS.map((modelOption) => (
                              <SelectItem
                                key={modelOption.name}
                                value={modelOption.name}
                              >
                                {modelOption.display}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>

                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          </>
        )
      ) : (
        <>
        <ChatBox
          visible={chatboxExpanded}
          context={{ problemStatement }}
          model={modal}
          apikey={apiKey}
          heandelModel={heandelModel}
          selectedModel={selectedModel}
        />
        </>
      )}
      <Tooltip>
        <TooltipTrigger asChild>
        <Button
          size={'icon'}
          onClick={() => setChatboxExpanded(!chatboxExpanded)}
        >
            <div className="bg-black rounded-xl w-16 h-12 flex items-center justify-center">
              <img src={logoUrl} alt="Logo" className="h-12 w-12 object-contain rounded-xl" />
            </div>
        </Button>
        </TooltipTrigger>
        <TooltipContent side="top" align="center">
          <p>Stuck on a problem? Ask me</p>
        </TooltipContent>
      </Tooltip>
    </div>
  )
}

export default ContentPage

// Add SkeletonCard component
function SkeletonCard() {
  return (
    <div className="flex flex-col space-y-3">
      <Skeleton className="h-[125px] w-[250px] rounded-xl" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-[250px]" />
        <Skeleton className="h-4 w-[200px]" />
      </div>
    </div>
  )
}

// Helper to highlight complexity lines (deprecated - now handled by CSS)
function highlightComplexity(text: string): string {
  return text; // No longer needed since ReactMarkdown handles markdown
}

// Helper to extract Markdown links from text
function extractMarkdownLinks(text: string): { label: string; url: string }[] {
  const regex = /\[([^\]]+)\]\(([^)]+)\)/g;
  const links: { label: string; url: string }[] = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    links.push({ label: match[1], url: match[2] });
  }
  return links;
}

// Helper to remove Markdown links from text
function removeMarkdownLinks(text: string): string {
  return text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '').replace(/\n{2,}/g, '\n').trim();
}

// Helper to extract complexity lines and their explanations from code blocks
function extractComplexityAndExplanationsFromCodeBlock(code: string): { code: string, complexities: { label: string, explanation: string }[] } {
  const lines = code.split(/\n/);
  const complexities: { label: string, explanation: string }[] = [];
  const codeLines: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    // Match complexity line (no markdown formatting expected)
    const match = /^(Time|Space) Complexity:\s*([A-Za-z0-9_().*+\-\/ ]+)$/i.exec(line);
    if (match) {
      // match[1] = 'Time' or 'Space', match[2] = complexity value
      const label = `${match[1]} Complexity: ${match[2].trim()}`;
      let explanation = '';
      // Check if next line is a non-empty explanation (not another complexity line or code block)
      if (i + 1 < lines.length && lines[i + 1].trim() && !/^(Time|Space) Complexity:/i.test(lines[i + 1].trim()) && !/^```/.test(lines[i + 1].trim())) {
        explanation = lines[i + 1].trim();
        i++;
      }
      complexities.push({ label, explanation });
    } else {
      codeLines.push(lines[i]);
    }
    i++;
  }
  return { code: codeLines.join('\n').trim(), complexities };
}
