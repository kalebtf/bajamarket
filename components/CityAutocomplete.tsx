'use client'

import { useState, useEffect, useRef } from 'react'
import { Input } from '@/components/ui/input'
import { normalizeCity, formatCityDisplay } from '@/lib/utils/geo'
import { MapPin, Loader2 } from 'lucide-react'

interface CityAutocompleteProps {
  value: string
  onChange: (value: string) => void
  state?: string
  placeholder?: string
  required?: boolean
  className?: string
}

export function CityAutocomplete({
  value,
  onChange,
  state,
  placeholder = 'Escribe tu ciudad',
  required = false,
  className = '',
}: CityAutocompleteProps) {
  const [inputValue, setInputValue] = useState(formatCityDisplay(value))
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [loading, setLoading] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<NodeJS.Timeout>()

  // Update input when external value changes
  useEffect(() => {
    setInputValue(formatCityDisplay(value))
  }, [value])

  // Close suggestions when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowSuggestions(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Fetch suggestions from API
  const fetchSuggestions = async (query: string) => {
    if (!query || query.length < 2) {
      setSuggestions([])
      return
    }

    setLoading(true)
    try {
      const params = new URLSearchParams({ q: query })
      if (state) params.append('state', state)

      const response = await fetch(`/api/cities/suggest?${params}`)
      const data = await response.json()

      if (data.suggestions) {
        setSuggestions(data.suggestions)
        setShowSuggestions(true)
      }
    } catch (error) {
      console.error('Error fetching city suggestions:', error)
      setSuggestions([])
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value
    setInputValue(newValue)
    setSelectedIndex(-1)

    // Debounce API calls
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    debounceRef.current = setTimeout(() => {
      fetchSuggestions(newValue)
    }, 300)
  }

  const handleSelectSuggestion = (suggestion: string) => {
    const displayValue = formatCityDisplay(suggestion)
    setInputValue(displayValue)
    onChange(suggestion) // Pass normalized value to parent
    setShowSuggestions(false)
    setSuggestions([])
    setSelectedIndex(-1)
  }

  const handleBlur = () => {
    // Normalize the input value on blur
    setTimeout(() => {
      const normalized = normalizeCity(inputValue)
      if (normalized) {
        onChange(normalized)
        setInputValue(formatCityDisplay(normalized))
      }
      setShowSuggestions(false)
    }, 200) // Small delay to allow click on suggestion
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setSelectedIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : prev
        )
        break
      case 'ArrowUp':
        e.preventDefault()
        setSelectedIndex(prev => (prev > 0 ? prev - 1 : -1))
        break
      case 'Enter':
        e.preventDefault()
        if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
          handleSelectSuggestion(suggestions[selectedIndex])
        } else if (inputValue) {
          // Accept custom input
          const normalized = normalizeCity(inputValue)
          onChange(normalized)
          setShowSuggestions(false)
        }
        break
      case 'Escape':
        setShowSuggestions(false)
        setSelectedIndex(-1)
        break
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onBlur={handleBlur}
          onFocus={() => {
            if (suggestions.length > 0) {
              setShowSuggestions(true)
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          required={required}
          className={`pl-10 pr-10 ${className}`}
          autoComplete="off"
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 animate-spin" />
        )}
      </div>

      {/* Suggestions Dropdown */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-auto">
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => handleSelectSuggestion(suggestion)}
              className={`w-full px-4 py-2 text-left hover:bg-gray-50 transition-colors flex items-center gap-2 ${
                index === selectedIndex ? 'bg-primary/10' : ''
              }`}
            >
              <MapPin className="h-3 w-3 text-gray-400 flex-shrink-0" />
              <span className="text-sm">{formatCityDisplay(suggestion)}</span>
            </button>
          ))}
        </div>
      )}

      {/* Helper text */}
      <p className="text-xs text-gray-500 mt-1">
        Escribe tu ciudad. Puedes seleccionar de la lista o ingresar una nueva.
      </p>
    </div>
  )
}
