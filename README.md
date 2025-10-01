# DeskyNews - Advanced News Aggregator

A modern, responsive news aggregator that fetches headlines from multiple sources with advanced features like offline support, retry mechanisms, and circuit breakers.

## 🚀 Features

### Core Features
- **Multiple News Sources**: Fetches from NewsAPI, Guardian, and NY Times
- **Parallel Processing**: Uses Promise.all for concurrent API requests
- **Category Filtering**: Filter news by General, Sports, Business, and Technology
- **Responsive Design**: Optimized for all device sizes

### Advanced Features
- **Retry Mechanism**: Automatically retries failed requests up to 2 times with exponential backoff
- **Timeout Protection**: 3-second timeout for API calls using AbortController
- **Circuit Breaker**: Disables failing sources after 3 consecutive failures for 30 seconds
- **Promise Pool**: Limits concurrent requests to 3 for better performance
- **Offline Support**: Service Worker caches news for offline viewing
- **Real-time Status**: Visual indicators show source health and loading states

### UI/UX Features
- **Modern Design**: Glassmorphism effects with gradient backgrounds
- **Smooth Animations**: Hover effects and loading animations
- **Loading Spinner**: Shows progress while fetching from multiple sources
- **Error Handling**: Graceful error messages with retry options
- **Touch Optimized**: Mobile-friendly interface with proper touch targets

## 🛠️ Technologies Used

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **APIs**: NewsAPI for news data
- **PWA**: Service Worker for offline functionality
- **Design**: CSS Grid, Flexbox, CSS Custom Properties
- **Fonts**: Inter font family for modern typography

## 📱 Responsive Breakpoints

- **Mobile**: 480px and below
- **Tablet**: 768px and below
- **Desktop**: Above 768px

## 🎨 Design Features

- **Color Scheme**: Dark theme with purple/blue gradients
- **Typography**: Inter font with responsive sizing using clamp()
- **Layout**: CSS Grid with auto-fit columns
- **Effects**: Backdrop blur, shadows, and smooth transitions

## 🔧 API Configuration

The app uses NewsAPI with the following endpoints:
- **Main Source**: `https://newsapi.org/v2/top-headlines`
- **Guardian**: `https://newsapi.org/v2/everything?domains=theguardian.com`
- **NY Times**: `https://newsapi.org/v2/everything?domains=nytimes.com`

## 🚀 Getting Started

1. Clone the repository:
   ```bash
   git clone https://github.com/degasreekanth/newsaggregator.git
   ```

2. Navigate to the project directory:
   ```bash
   cd newsaggregator
   ```

3. Open `index.html` in your browser or serve with a local server:
   ```bash
   python -m http.server 8000
   ```

4. Visit `http://localhost:8000` to view the application

## 📊 Performance Features

- **Caching**: localStorage and Service Worker caching
- **Deduplication**: Removes duplicate articles across sources
- **Lazy Loading**: Optimized image loading
- **Efficient Rendering**: Minimal DOM manipulation

## 🌐 Browser Support

- Chrome 88+
- Firefox 85+
- Safari 14+
- Edge 88+

## 📝 Project Structure

```
newsaggregator/
├── index.html          # Main HTML file
├── styles.css          # Responsive CSS styles
├── script.js           # Main application logic
├── sw.js              # Service Worker for offline support
└── README.md          # Project documentation
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

## 👨‍💻 Author

**Sreekanth Dega**
- GitHub: [@degasreekanth](https://github.com/degasreekanth)

## 🙏 Acknowledgments

- [NewsAPI](https://newsapi.org/) for providing news data
- [Font Awesome](https://fontawesome.com/) for icons
- [Google Fonts](https://fonts.google.com/) for Inter font family

---

⭐ Star this repository if you find it helpful!