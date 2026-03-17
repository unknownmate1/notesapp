import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import api from '../../utils/api';

export default function Profile() {
  const router = useRouter();
  const { user, logout, updateUser } = useAuthStore();
  const [isOnline, setIsOnline] = React.useState(user?.helper_profile?.is_online ?? true);

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  const toggleOnlineStatus = async () => {
    try {
      const response = await api.put('/users/toggle-online');
      setIsOnline(response.data.is_online);
      
      // Update user in store
      if (user) {
        const updatedUser = {
          ...user,
          helper_profile: {
            ...user.helper_profile,
            is_online: response.data.is_online,
          },
        };
        updateUser(updatedUser as any);
      }
    } catch (error) {
      console.error('Error toggling status:', error);
      Alert.alert('Error', 'Failed to update status');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView>
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
        </View>

        <View style={styles.profileSection}>
          <View style={styles.profileHeader}>
            {user?.profile_image ? (
              <Image source={{ uri: user.profile_image }} style={styles.profileImage} />
            ) : (
              <View style={[styles.profileImage, styles.placeholderImage]}>
                <Ionicons name="person" size={40} color="#999" />
              </View>
            )}
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{user?.name}</Text>
              <Text style={styles.profileEmail}>{user?.email}</Text>
              {user?.phone && (
                <Text style={styles.profilePhone}>{user.phone}</Text>
              )}
            </View>
          </View>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => router.push('/edit-profile')}
          >
            <Ionicons name="create-outline" size={20} color="#007AFF" />
            <Text style={styles.editButtonText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Helper Account</Text>
          {user?.is_helper ? (
            <>
              <View style={styles.onlineStatusContainer}>
                <View style={styles.onlineStatusLeft}>
                  <View style={[styles.statusDot, isOnline ? styles.statusDotOnline : styles.statusDotOffline]} />
                  <View>
                    <Text style={styles.onlineStatusTitle}>
                      {isOnline ? 'Available for Work' : 'Currently Offline'}
                    </Text>
                    <Text style={styles.onlineStatusSubtitle}>
                      {isOnline ? 'Clients can see and book you' : 'Hidden from search results'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={isOnline}
                  onValueChange={toggleOnlineStatus}
                  trackColor={{ false: '#E5E5E5', true: '#34C759' }}
                  thumbColor="#fff"
                />
              </View>
              
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => router.push('/helper-profile-setup')}
              >
                <View style={styles.menuItemLeft}>
                  <Ionicons name="briefcase-outline" size={24} color="#007AFF" />
                  <Text style={styles.menuItemText}>Manage Helper Profile</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
              </TouchableOpacity>
              <View style={styles.helperStats}>
                <View style={styles.statItem}>
                  <Ionicons name="star" size={20} color="#FFB800" />
                  <Text style={styles.statValue}>
                    {user.average_rating ? user.average_rating.toFixed(1) : 'New'}
                  </Text>
                  <Text style={styles.statLabel}>Rating</Text>
                </View>
                <View style={styles.statItem}>
                  <Ionicons name="people" size={20} color="#007AFF" />
                  <Text style={styles.statValue}>{user.total_reviews}</Text>
                  <Text style={styles.statLabel}>Reviews</Text>
                </View>
              </View>
              
              {user.helper_id && (
                <View style={styles.helperIdCard}>
                  <Ionicons name="id-card-outline" size={20} color="#007AFF" />
                  <View style={styles.helperIdInfo}>
                    <Text style={styles.helperIdLabel}>Helper ID</Text>
                    <Text style={styles.helperIdValue}>{user.helper_id}</Text>
                  </View>
                </View>
              )}
              
              {user.helper_profile?.account_status && (
                <View style={styles.statusCard}>
                  <View style={styles.statusHeader}>
                    <Ionicons
                      name={
                        user.helper_profile.account_status === 'approved'
                          ? 'checkmark-circle'
                          : user.helper_profile.account_status === 'rejected'
                          ? 'close-circle'
                          : 'time'
                      }
                      size={24}
                      color={
                        user.helper_profile.account_status === 'approved'
                          ? '#34C759'
                          : user.helper_profile.account_status === 'rejected'
                          ? '#FF3B30'
                          : '#FF9500'
                      }
                    />
                    <Text style={styles.statusTitle}>
                      Account Status:{' '}
                      {user.helper_profile.account_status.charAt(0).toUpperCase() +
                        user.helper_profile.account_status.slice(1)}
                    </Text>
                  </View>
                  <Text style={styles.statusDescription}>
                    {user.helper_profile.account_status === 'approved'
                      ? 'Your helper account is approved. You can start accepting bookings!'
                      : user.helper_profile.account_status === 'rejected'
                      ? 'Your helper application was not approved. Please contact support for more information.'
                      : 'Your helper profile is under review by the admin. You will be notified once approved.'}
                  </Text>
                </View>
              )}
            </>
          ) : (
            <TouchableOpacity
              style={styles.becomeHelperButton}
              onPress={() => router.push('/helper-profile-setup')}
            >
              <Ionicons name="briefcase" size={24} color="#fff" />
              <View style={styles.becomeHelperTextContainer}>
                <Text style={styles.becomeHelperTitle}>Become a Helper</Text>
                <Text style={styles.becomeHelperSubtitle}>Start earning by offering your services</Text>
              </View>
              <Ionicons name="arrow-forward" size={20} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          {user?.is_admin && (
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => router.push('/admin-panel')}
            >
              <View style={styles.menuItemLeft}>
                <Ionicons name="shield-checkmark-outline" size={24} color="#FF9500" />
                <Text style={[styles.menuItemText, { color: '#FF9500' }]}>Admin Panel</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
            <View style={styles.menuItemLeft}>
              <Ionicons name="log-out-outline" size={24} color="#FF3B30" />
              <Text style={[styles.menuItemText, { color: '#FF3B30' }]}>Logout</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Version 1.0.0</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
  },
  profileSection: {
    backgroundColor: '#fff',
    padding: 20,
    marginBottom: 16,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  profileImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginRight: 16,
  },
  placeholderImage: {
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 4,
  },
  profileEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  profilePhone: {
    fontSize: 14,
    color: '#666',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F4FF',
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  editButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  section: {
    backgroundColor: '#fff',
    padding: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuItemText: {
    fontSize: 16,
    color: '#000',
  },
  becomeHelperButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    borderRadius: 16,
    padding: 20,
    gap: 16,
  },
  becomeHelperTextContainer: {
    flex: 1,
  },
  becomeHelperTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  becomeHelperSubtitle: {
    fontSize: 13,
    color: '#E8F4FF',
  },
  helperStats: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 16,
  },
  statItem: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
  },
  versionContainer: {
    alignItems: 'center',
    padding: 20,
  },
  versionText: {
    fontSize: 12,
    color: '#999',
  },
  onlineStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F9F9F9',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  onlineStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  statusDotOnline: {
    backgroundColor: '#34C759',
  },
  statusDotOffline: {
    backgroundColor: '#FF3B30',
  },
  onlineStatusTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 2,
  },
  onlineStatusSubtitle: {
    fontSize: 12,
    color: '#666',
  },
  statusCard: {
    backgroundColor: '#F9F9F9',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  statusDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  helperIdCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F4FF',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    gap: 12,
  },
  helperIdInfo: {
    flex: 1,
  },
  helperIdLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  helperIdValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#007AFF',
    letterSpacing: 1,
  },
});
